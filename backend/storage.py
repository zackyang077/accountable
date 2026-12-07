"""Protect the local CRM file and SQLite's adjacent transaction files."""

import json
import os
import stat
import subprocess
from pathlib import Path


def prepare_database_file(path, *, managed_directory):
    directory = path.parent
    private_directory = managed_directory
    try:
        directory.mkdir(mode=0o700, parents=True)
        private_directory = True
    except FileExistsError:
        if not directory.is_dir():
            raise
    if private_directory and directory.is_symlink():
        raise ValueError(f"Use a real directory for Accountable data: {directory}")
    if private_directory and os.name != "nt":
        directory.chmod(0o700)

    # Atomically create an empty private file before SQLite puts any data in it.
    flags = os.O_RDWR | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    protected = []
    for suffix in ("", "-journal", "-wal", "-shm"):
        file = Path(str(path) + suffix)
        if file.is_symlink():
            raise ValueError(f"Use a regular file for Accountable data: {file}")
        try:
            fd = os.open(file, flags if suffix else flags | os.O_CREAT, 0o600)
        except FileNotFoundError:
            if suffix:
                continue
            raise
        try:
            if not stat.S_ISREG(os.fstat(fd).st_mode):
                raise ValueError(f"Use a regular file for Accountable data: {file}")
            if os.name != "nt":
                os.fchmod(fd, 0o600)
            protected.append(str(file.absolute()))
        finally:
            os.close(fd)

    if os.name == "nt":
        protect_windows_storage(directory.absolute(), private_directory, protected)


def protect_windows_storage(directory, managed, files):
    # Windows chmod only controls the read-only attribute. Use the native
    # security descriptor and let new journals inherit the directory's ACL.
    command = """
$ErrorActionPreference = 'Stop'
$settings = ConvertFrom-Json $env:ACCOUNTABLE_STORAGE_ACL
$user = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$directory = Get-Item -Force -LiteralPath $settings.directory
$access = [Security.AccessControl.AccessControlSections]::Access
if ($settings.managed) {
    $acl = New-Object Security.AccessControl.DirectorySecurity
    $acl.SetSecurityDescriptorSddlForm("D:P(A;OICI;FA;;;$user)", $access)
    $directory.SetAccessControl($acl)
} else {
    # A custom directory belongs to the caller. Future journals must already
    # inherit a private ACL there, independently of the database file's ACL.
    $trusted = @($user, 'S-1-5-18', 'S-1-5-32-544', 'S-1-3-0', 'S-1-3-4')
    $rules = $directory.GetAccessControl().GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])
    foreach ($rule in $rules) {
        if ($rule.AccessControlType -eq 'Allow' -and ($rule.InheritanceFlags -band [Security.AccessControl.InheritanceFlags]::ObjectInherit) -and
            $trusted -notcontains $rule.IdentityReference.Value) {
            throw 'Choose a private directory for ACCOUNTABLE_DB so SQLite transaction files stay private.'
        }
    }
}
foreach ($path in $settings.files) {
    $file = Get-Item -Force -LiteralPath $path
    $acl = New-Object Security.AccessControl.FileSecurity
    $acl.SetSecurityDescriptorSddlForm("D:P(A;;FA;;;$user)", $access)
    $file.SetAccessControl($acl)
}
"""
    settings = json.dumps({"directory": str(directory), "managed": managed, "files": files})
    powershell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    subprocess.run(
        [str(powershell), "-NoProfile", "-NonInteractive", "-Command", command],
        env=os.environ | {"ACCOUNTABLE_STORAGE_ACL": settings}, check=True,
    )
