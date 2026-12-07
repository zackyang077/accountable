const dollars = new Intl.NumberFormat('en-US', {maximumFractionDigits: 2});
const fractions = new Intl.NumberFormat('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const money = (cents: number) => 'USD ' + (cents % 100 ? fractions : dollars).format(cents / 100);
export const localDate = (value: string) => new Date(value.length === 10 ? value + 'T12:00:00' : value);
export const dateLabel = (value: string) => localDate(value).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: 'numeric',
});
export const monthLabel = (month: string) => localDate(month + '-01').toLocaleDateString('en-US', {month: 'short', year: 'numeric'});
