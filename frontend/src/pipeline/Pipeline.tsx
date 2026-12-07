import {useState} from 'react';
import {
  DndContext, DragOverlay, PointerSensor, KeyboardSensor, pointerWithin, rectIntersection,
  useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection,
} from '@dnd-kit/core';
import {CalendarDays, GripVertical, Plus} from 'lucide-react';
import {useData} from '../data';
import {dateLabel, localDate, money} from '../format';
import {ViewHeader} from '../ViewHeader';
import {RecordForm} from '../records';
import {isOpen, STAGES, type Deal, type Stage, type Totals} from '../types';
import {column, totals} from './board';
import {useDealMove} from './useDealMove';
import {OpenMetrics} from './OpenMetrics';
import {OpenStageShare} from './OpenStageShare';
import './pipeline.css';

const collision: CollisionDetection = args => {
  const hits = args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);
  // The two card halves lie inside their column. Prefer the precise insertion point.
  const edge = hits.find(hit => !String(hit.id).startsWith('stage:'));
  return edge ? [edge] : hits;
};
const cardDate = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: '2-digit'});
function DropEdge({id, edge}: {id: number; edge: 'before' | 'after'}) {
  const {setNodeRef, isOver} = useDroppable({id: edge + ':' + id});
  return <span ref={setNodeRef} className={'drop-edge ' + edge + (isOver ? ' over' : '')}/>;
}
function DealCard({deal, organization, disabled}: {deal: Deal; organization: string; disabled: boolean}) {
  const {attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging} = useDraggable({id: deal.id, disabled});
  return <article ref={setNodeRef} data-deal-id={deal.id} aria-label={deal.late ? deal.name + ', late' : deal.name}
    onPointerDown={event => {
      if (!(event.target as Element).closest('a, button')) listeners?.onPointerDown?.(event);
    }} className={'deal-card' + (isDragging ? ' dragging' : '')}>
    <DropEdge id={deal.id} edge="before"/><DropEdge id={deal.id} edge="after"/>
    <div className="card-top"><span className="card-id">D-{String(deal.id).padStart(3,'0')}</span>
      <button ref={setActivatorNodeRef} {...attributes} {...listeners} className="grip" disabled={disabled}
        aria-label={'Drag ' + deal.name} title={deal.stage === 'Won' ? 'Reorder within Won' : 'Drag to move'}>
        {deal.late ? <span className="late">Late</span> : <GripVertical size={14}/>}
      </button>
    </div>
    <a className="card-name" href={'#/deals/' + deal.id}>{deal.name}</a>
    <a className="card-company" href={'#/organizations/' + deal.organization_id}>{organization}</a>
    <div className="card-value">{money(deal.value_cents)}</div>
    <div className="card-details"><span title="Probability">{deal.probability}%</span>
      <time dateTime={deal.expected_close_date} title={'Expected close: ' + dateLabel(deal.expected_close_date)}>
        <CalendarDays size={12}/>{cardDate.format(localDate(deal.expected_close_date))}
      </time>
    </div>
  </article>;
}
function StageColumn({stage, rows, values, disabled, add, organizations, dragging}: {
  stage: Stage; rows: Deal[]; values: Totals; disabled: boolean; add(): void; organizations: Map<number,string>; dragging?: Deal;
}) {
  const unavailable = dragging?.stage === 'Won' && stage !== 'Won';
  const {setNodeRef, isOver} = useDroppable({id: 'stage:' + stage});
  return <section ref={setNodeRef} aria-label={stage} data-stage={stage}
    className={'stage-column' + (isOver && !unavailable ? ' targeted' : '') + (unavailable ? ' unavailable' : '')}>
    <header className="stage-title"><h2>{stage}</h2>
      <span className="stage-count">{rows.length}</span></header>
    <dl className="stage-values"><div><dt>Value</dt><dd>{money(values.value_cents)}</dd></div>
      <div><dt>Weighted</dt><dd>{money(values.weighted_cents)}</dd></div></dl>
    <div className="stage-cards">{rows.map(d => <DealCard key={d.id} deal={d} organization={organizations.get(d.organization_id) ?? ''} disabled={disabled}/>)}
      {!rows.length && <p className="empty-column">No deals in {stage}</p>}</div>
    <button type="button" className="add-card" onClick={add} disabled={disabled}><Plus size={14}/>Add deal</button>
  </section>;
}
export function Pipeline() {
  const {state} = useData();
  const board = useDealMove();
  const [adding, setAdding] = useState<Stage>();
  const [active, setActive] = useState<number>();
  const sensors = useSensors(useSensor(PointerSensor, {activationConstraint: {distance: 4}}), useSensor(KeyboardSensor));
  const dragging = board.deals.find(d => d.id === active);
  const companies = new Map(state.organizations.map(org => [org.id, org.name]));
  const openDeals = board.deals.filter(d => isOpen(d.stage));
  const open = board.optimistic ? totals(openDeals) : state.dashboard.open;
  const columns = STAGES.map(stage => {
    const rows = column(board.deals, stage);
    const saved = state.dashboard.columns.find(c => c.stage === stage);
    const values = board.optimistic || !saved ? totals(rows) : saved;
    return {stage, rows, ...values};
  });
  return <>
    <ViewHeader title="Pipeline"/>
    <section className="panel board-summary" aria-label="Open pipeline">
      <OpenMetrics values={open} count={openDeals.length}/>
      <OpenStageShare stages={columns}/>
    </section>
    {board.error && <div role="alert" className="error-banner">{board.error} {board.needsRefresh && <button onClick={board.reload}>Reload board</button>}</div>}
    <DndContext sensors={sensors} collisionDetection={collision} onDragStart={e => setActive(Number(e.active.id))}
      onDragCancel={() => setActive(undefined)} onDragEnd={e => { setActive(undefined); if (e.over) void board.move(Number(e.active.id), String(e.over.id)); }}>
      <div className="board-scroll" role="region" tabIndex={0} aria-label="Scrollable pipeline"><div className="board-columns">
        {columns.map(c =>
          <StageColumn key={c.stage} stage={c.stage} rows={c.rows} values={c} organizations={companies}
            disabled={board.optimistic} dragging={dragging} add={() => setAdding(c.stage)}/>)}
      </div></div>
      <DragOverlay dropAnimation={null}>{dragging && <div className="drag-preview"><GripVertical size={16}/>{dragging.name}</div>}</DragOverlay>
    </DndContext>
    {adding && <RecordForm kind="deals" initialStage={adding} onClose={() => setAdding(undefined)}/>}
  </>;
}
