import { useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Edit3,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useWorkspaceStore } from '@/app/stores';
import { ACCENTS, type Accent, type Board, type Card, type Column } from '@/app/domain/schemas';
import { cn } from '@/lib/utils';

function compareOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const collisionDetection: CollisionDetection = (args) => {
  const activeId = String(args.active.id);
  const pointerCollisions = pointerWithin(args);
  const pool = pointerCollisions.length > 0 ? pointerCollisions : closestCenter(args);
  if (activeId.startsWith('col:')) {
    const cols = pool.filter((collision) => String(collision.id).startsWith('col:'));
    if (cols.length > 0) return cols;
    return [];
  }
  if (activeId.startsWith('card:')) {
    const cards = pool.filter((collision) => String(collision.id).startsWith('card:'));
    if (cards.length > 0) return cards;
    const cols = pool.filter((collision) => String(collision.id).startsWith('col:'));
    return cols;
  }
  return pool;
};

function AccentPicker({
  value,
  onChange,
  label = 'Color',
}: {
  value: Accent;
  onChange: (accent: Accent) => void;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {ACCENTS.map((accent) => (
        <button
          key={accent}
          type="button"
          data-accent={accent}
          aria-label={`${label}: ${accent}`}
          aria-pressed={value === accent}
          data-testid={`accent-${accent}`}
          onClick={() => onChange(accent)}
          className={cn(
            'size-7 rounded-md border-2 bg-space transition-transform focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none',
            value === accent
              ? 'scale-110 border-foreground'
              : 'border-transparent hover:scale-105',
          )}
        />
      ))}
    </div>
  );
}

function ColumnCard({
  card,
  index,
  siblingCards,
  columnId,
  columns,
  onOpen,
}: {
  card: Card;
  index: number;
  siblingCards: Card[];
  columnId: string;
  columns: Column[];
  onOpen: (card: Card) => void;
}) {
  const moveCard = useWorkspaceStore((state) => state.moveCard);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `card:${card.id}`,
    data: { type: 'card', cardId: card.id, columnId },
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const otherColumns = columns.filter((column) => column.id !== columnId);
  return (
    <li
      ref={setNodeRef}
      style={style}
      data-testid={`card-${card.id}`}
      data-card-id={card.id}
      className={cn(
        'group rounded-md border border-border bg-card p-2 shadow-sm',
        isDragging && 'opacity-60 ring-2 ring-space',
      )}
    >
      <div className="flex items-start gap-1.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag card ${card.title}`}
          data-testid={`card-drag-${card.id}`}
          className="mt-0.5 rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <GripVertical className="size-3.5" />
        </button>
        <button
          type="button"
          data-testid={`card-open-${card.id}`}
          onClick={() => onOpen(card)}
          className="min-w-0 flex-1 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <span className="block text-sm font-medium break-words">{card.title}</span>
          {card.bodyMd.trim() && (
            <span className="mt-1 line-clamp-2 block text-xs whitespace-pre-line text-muted-foreground">
              {card.bodyMd}
            </span>
          )}
          {card.labels.length > 0 && (
            <span className="mt-1.5 flex flex-wrap gap-1">
              {card.labels.map((label) => (
                <Badge key={label}>{label}</Badge>
              ))}
            </span>
          )}
        </button>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          aria-label={`Move card ${card.title} up`}
          title="Move up"
          disabled={index === 0}
          onClick={() => void moveCard(card.id, columnId, index - 1)}
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <ArrowUp className="size-3" />
        </button>
        <button
          type="button"
          aria-label={`Move card ${card.title} down`}
          title="Move down"
          disabled={index === siblingCards.length - 1}
          onClick={() => void moveCard(card.id, columnId, index + 1)}
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <ArrowDown className="size-3" />
        </button>
        {otherColumns.length > 0 && (
          <Select
            aria-label={`Move card ${card.title} to column`}
            data-testid={`card-move-select-${card.id}`}
            value=""
            onChange={(event) => {
              const target = event.target.value;
              if (!target) return;
              const targetCards = useWorkspaceStore
                .getState()
                .cards.filter(
                  (entry) =>
                    entry.columnId === target && entry.boardId === card.boardId,
                )
                .sort((a, b) => compareOrder(a.order, b.order));
              void moveCard(card.id, target, targetCards.length);
            }}
            className="h-6 w-auto max-w-[9rem] px-1 text-[11px]"
          >
            <option value="">Move to…</option>
            {otherColumns.map((column) => (
              <option key={column.id} value={column.id}>
                {column.title}
              </option>
            ))}
          </Select>
        )}
      </div>
    </li>
  );
}

function BoardColumn({
  column,
  index,
  boardColumns,
  cards,
  columns,
  onEdit,
  onDelete,
  onAddCard,
  onOpenCard,
}: {
  column: Column;
  index: number;
  boardColumns: Column[];
  cards: Card[];
  columns: Column[];
  onEdit: (column: Column) => void;
  onDelete: (column: Column) => void;
  onAddCard: (columnId: string) => void;
  onOpenCard: (card: Card) => void;
}) {
  const moveColumn = useWorkspaceStore((state) => state.moveColumn);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `col:${column.id}`,
    data: { type: 'col', columnId: column.id },
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  return (
    <section
      ref={setNodeRef}
      style={style}
      data-testid={`column-${column.id}`}
      aria-label={`Column ${column.title}`}
      className={cn(
        'flex w-72 shrink-0 flex-col rounded-lg border border-border bg-surface-sunken p-2',
        isDragging && 'opacity-70 ring-2 ring-space',
      )}
    >
      <header className="mb-2 flex items-center gap-1 px-0.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag column ${column.title}`}
          data-testid={`column-drag-${column.id}`}
          className="rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <GripVertical className="size-3.5" />
        </button>
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold" data-testid={`column-title-${column.id}`}>
          {column.title}
        </h3>
        <span className="font-mono text-[11px] text-muted-foreground">{cards.length}</span>
        <button
          type="button"
          aria-label={`Move column ${column.title} left`}
          title="Move left"
          disabled={index === 0}
          onClick={() => void moveColumn(column.id, index - 1)}
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <ArrowLeft className="size-3" />
        </button>
        <button
          type="button"
          aria-label={`Move column ${column.title} right`}
          title="Move right"
          disabled={index === boardColumns.length - 1}
          onClick={() => void moveColumn(column.id, index + 1)}
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <ArrowRight className="size-3" />
        </button>
        <button
          type="button"
          aria-label={`Rename column ${column.title}`}
          title="Rename column"
          data-testid={`column-edit-${column.id}`}
          onClick={() => onEdit(column)}
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <Edit3 className="size-3" />
        </button>
        <button
          type="button"
          aria-label={`Delete column ${column.title}`}
          title="Delete column"
          data-testid={`column-delete-${column.id}`}
          onClick={() => onDelete(column)}
          className="rounded-sm p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <Trash2 className="size-3" />
        </button>
      </header>
      <SortableContext
        items={cards.map((card) => `card:${card.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <ul className="m-0 flex min-h-12 list-none flex-col gap-1.5 p-0" data-testid={`column-cards-${column.id}`}>
          {cards.map((card, cardIndex) => (
            <ColumnCard
              key={card.id}
              card={card}
              index={cardIndex}
              siblingCards={cards}
              columnId={column.id}
              columns={columns}
              onOpen={onOpenCard}
            />
          ))}
        </ul>
      </SortableContext>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        data-testid={`add-card-${column.id}`}
        className="mt-2 justify-start text-muted-foreground"
        onClick={() => onAddCard(column.id)}
      >
        <Plus className="size-3.5" /> Add card
      </Button>
    </section>
  );
}

export default function BoardTab() {
  const boards = useWorkspaceStore((state) => state.boards);
  const columns = useWorkspaceStore((state) => state.columns);
  const cards = useWorkspaceStore((state) => state.cards);
  const activeBoardId = useWorkspaceStore((state) => state.activeBoardId);
  const setActiveBoard = useWorkspaceStore((state) => state.setActiveBoard);
  const createBoard = useWorkspaceStore((state) => state.createBoard);
  const updateBoard = useWorkspaceStore((state) => state.updateBoard);
  const deleteBoard = useWorkspaceStore((state) => state.deleteBoard);
  const moveBoard = useWorkspaceStore((state) => state.moveBoard);
  const moveColumn = useWorkspaceStore((state) => state.moveColumn);
  const createColumn = useWorkspaceStore((state) => state.createColumn);
  const updateColumn = useWorkspaceStore((state) => state.updateColumn);
  const deleteColumn = useWorkspaceStore((state) => state.deleteColumn);
  const createCard = useWorkspaceStore((state) => state.createCard);
  const updateCard = useWorkspaceStore((state) => state.updateCard);
  const deleteCard = useWorkspaceStore((state) => state.deleteCard);
  const moveCard = useWorkspaceStore((state) => state.moveCard);

  const sortedBoards = useMemo(
    () => [...boards].sort((a, b) => compareOrder(a.order, b.order)),
    [boards],
  );
  const activeBoard = sortedBoards.find((board) => board.id === activeBoardId) ?? sortedBoards[0] ?? null;
  const boardColumns = useMemo(
    () =>
      activeBoard
        ? columns
            .filter((column) => column.boardId === activeBoard.id)
            .sort((a, b) => compareOrder(a.order, b.order))
        : [],
    [columns, activeBoard],
  );
  const cardsByColumn = useMemo(() => {
    const map = new Map<string, Card[]>();
    for (const column of boardColumns) {
      map.set(
        column.id,
        cards
          .filter((card) => card.columnId === column.id)
          .sort((a, b) => compareOrder(a.order, b.order)),
      );
    }
    return map;
  }, [cards, boardColumns]);

  // Dialogs
  const [boardDialog, setBoardDialog] = useState<{ mode: 'create' | 'edit'; board?: Board } | null>(null);
  const [boardName, setBoardName] = useState('');
  const [boardColor, setBoardColor] = useState<Accent>('slate');
  const [boardError, setBoardError] = useState('');
  const [deleteBoardTarget, setDeleteBoardTarget] = useState<Board | null>(null);

  const [columnDialog, setColumnDialog] = useState<{ mode: 'create' | 'edit'; column?: Column } | null>(null);
  const [columnTitle, setColumnTitle] = useState('');
  const [columnError, setColumnError] = useState('');
  const [deleteColumnTarget, setDeleteColumnTarget] = useState<Column | null>(null);
  const [columnDeleteDestination, setColumnDeleteDestination] = useState('');
  const [columnDeleteCardsExplicitly, setColumnDeleteCardsExplicitly] = useState(false);
  const [columnDeleteError, setColumnDeleteError] = useState('');

  const [cardDialog, setCardDialog] = useState<{ mode: 'create' | 'edit'; columnId: string; card?: Card } | null>(null);
  const [cardTitle, setCardTitle] = useState('');
  const [cardBody, setCardBody] = useState('');
  const [cardLabels, setCardLabels] = useState('');
  const [cardError, setCardError] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const openCreateBoard = () => {
    setBoardName('');
    setBoardColor('slate');
    setBoardError('');
    setBoardDialog({ mode: 'create' });
  };
  const openEditBoard = (board: Board) => {
    setBoardName(board.name);
    setBoardColor(board.color);
    setBoardError('');
    setBoardDialog({ mode: 'edit', board });
  };
  const submitBoard = async () => {
    if (!boardName.trim()) {
      setBoardError('Board name is required');
      return;
    }
    try {
      if (boardDialog?.mode === 'edit' && boardDialog.board) {
        await updateBoard(boardDialog.board.id, { name: boardName, color: boardColor });
      } else {
        await createBoard({ name: boardName, color: boardColor });
      }
      setBoardDialog(null);
    } catch (error) {
      setBoardError(error instanceof Error ? error.message : 'Could not save board');
    }
  };

  const openCreateColumn = () => {
    setColumnTitle('');
    setColumnError('');
    setColumnDialog({ mode: 'create' });
  };
  const openEditColumn = (column: Column) => {
    setColumnTitle(column.title);
    setColumnError('');
    setColumnDialog({ mode: 'edit', column });
  };
  const submitColumn = async () => {
    if (!columnTitle.trim()) {
      setColumnError('Column title is required');
      return;
    }
    if (!activeBoard) return;
    try {
      if (columnDialog?.mode === 'edit' && columnDialog.column) {
        await updateColumn(columnDialog.column.id, { title: columnTitle });
      } else {
        await createColumn(activeBoard.id, { title: columnTitle });
      }
      setColumnDialog(null);
    } catch (error) {
      setColumnError(error instanceof Error ? error.message : 'Could not save column');
    }
  };

  const openDeleteColumn = (column: Column) => {
    setDeleteColumnTarget(column);
    setColumnDeleteDestination('');
    setColumnDeleteCardsExplicitly(false);
    setColumnDeleteError('');
  };
  const deleteColumnCardCount = deleteColumnTarget
    ? (cardsByColumn.get(deleteColumnTarget.id) ?? []).length
    : 0;
  const submitDeleteColumn = async () => {
    if (!deleteColumnTarget) return;
    try {
      if (deleteColumnCardCount > 0) {
        if (columnDeleteDestination) {
          await deleteColumn(deleteColumnTarget.id, { moveToColumnId: columnDeleteDestination });
        } else if (columnDeleteCardsExplicitly) {
          await deleteColumn(deleteColumnTarget.id, { deleteCards: true });
        } else {
          setColumnDeleteError('Choose a column to move cards to, or confirm deleting its cards.');
          return;
        }
      } else {
        await deleteColumn(deleteColumnTarget.id);
      }
      setDeleteColumnTarget(null);
    } catch (error) {
      setColumnDeleteError(error instanceof Error ? error.message : 'Could not delete column');
    }
  };

  const openCreateCard = (columnId: string) => {
    setCardTitle('');
    setCardBody('');
    setCardLabels('');
    setCardError('');
    setCardDialog({ mode: 'create', columnId });
  };
  const openEditCard = (card: Card) => {
    setCardTitle(card.title);
    setCardBody(card.bodyMd);
    setCardLabels(card.labels.join(', '));
    setCardError('');
    setCardDialog({ mode: 'edit', columnId: card.columnId, card });
  };
  const submitCard = async () => {
    if (!cardDialog) return;
    if (!cardTitle.trim()) {
      setCardError('Card title is required');
      return;
    }
    const labels = cardLabels
      .split(',')
      .map((label) => label.trim())
      .filter(Boolean);
    try {
      if (cardDialog.mode === 'edit' && cardDialog.card) {
        await updateCard(cardDialog.card.id, {
          title: cardTitle,
          bodyMd: cardBody,
          labels,
        });
      } else {
        await createCard(cardDialog.columnId, { title: cardTitle, bodyMd: cardBody, labels });
      }
      setCardDialog(null);
    } catch (error) {
      setCardError(error instanceof Error ? error.message : 'Could not save card');
    }
  };
  const deleteCardFromDialog = async () => {
    if (!cardDialog?.card) return;
    await deleteCard(cardDialog.card.id);
    setCardDialog(null);
  };

  const onDragEnd = async (event: DragEndEvent) => {
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    if (!overId) return;
    if (activeId.startsWith('col:') && overId.startsWith('col:')) {
      const activeColId = activeId.slice(4);
      const overColId = overId.slice(4);
      if (activeColId === overColId) return;
      const ids = boardColumns.map((column) => column.id);
      const newIndex = ids.indexOf(overColId);
      if (newIndex >= 0) await moveColumn(activeColId, newIndex);
      return;
    }
    if (!activeId.startsWith('card:')) return;
    const cardId = activeId.slice(5);
    const overCard = overId.startsWith('card:')
      ? cards.find((card) => card.id === overId.slice(5))
      : undefined;
    let targetColumnId: string | null = null;
    let targetIndex = 0;
    if (overCard) {
      if (overCard.id === cardId) return;
      targetColumnId = overCard.columnId;
      const destination = cards
        .filter((card) => card.columnId === targetColumnId)
        .sort((a, b) => compareOrder(a.order, b.order));
      targetIndex = destination.findIndex((card) => card.id === overCard.id);
    } else if (overId.startsWith('col:')) {
      targetColumnId = overId.slice(4);
      const destination = cards
        .filter((card) => card.columnId === targetColumnId && card.id !== cardId)
        .sort((a, b) => compareOrder(a.order, b.order));
      targetIndex = destination.length;
    }
    if (!targetColumnId) return;
    await moveCard(cardId, targetColumnId, Math.max(0, targetIndex));
  };

  if (!activeBoard) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center" data-testid="board-empty">
        <p className="font-serif text-xl">No boards yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          A board is a kanban view of your work. Create a board, add columns for stages like Todo
          and Done, then move cards through them.
        </p>
        <Button type="button" data-testid="create-first-board" onClick={openCreateBoard}>
          <Plus className="size-4" /> Create board
        </Button>
        <Dialog open={boardDialog !== null} onOpenChange={(open) => !open && setBoardDialog(null)}>
          <DialogContent data-testid="board-dialog">
            <DialogHeader>
              <DialogTitle>New board</DialogTitle>
              <DialogDescription>Give this board a name and an accent color.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <div className="grid gap-1">
                <Label htmlFor="board-name">Board name</Label>
                <Input
                  id="board-name"
                  data-testid="board-name-input"
                  value={boardName}
                  onChange={(event) => setBoardName(event.target.value)}
                  placeholder="Roadmap"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void submitBoard();
                  }}
                />
              </div>
              <div className="grid gap-1">
                <Label>Color</Label>
                <AccentPicker value={boardColor} onChange={setBoardColor} label="Board color" />
              </div>
              {boardError && (
                <p role="alert" className="text-xs text-destructive">
                  {boardError}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setBoardDialog(null)}>
                Cancel
              </Button>
              <Button type="button" data-testid="save-board" onClick={() => void submitBoard()}>
                Create board
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  const activeBoardIndex = sortedBoards.findIndex((board) => board.id === activeBoard.id);

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="board-view">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
        <nav aria-label="Boards" className="flex flex-wrap items-center gap-1">
          {sortedBoards.map((board) => (
            <button
              key={board.id}
              type="button"
              data-testid={`board-tab-${board.id}`}
              data-accent={board.color}
              aria-current={board.id === activeBoard.id ? 'true' : undefined}
              onClick={() => void setActiveBoard(board.id)}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none',
                board.id === activeBoard.id
                  ? 'bg-space-soft font-medium text-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <span className="size-2 rounded-full bg-space" aria-hidden />
              {board.name}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <Button type="button" size="sm" variant="outline" data-testid="new-board" onClick={openCreateBoard}>
            <Plus className="size-3.5" /> New board
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            data-testid="edit-board"
            onClick={() => openEditBoard(activeBoard)}
          >
            <Edit3 className="size-3.5" /> Rename
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label="Move board left"
            data-testid="move-board-left"
            disabled={activeBoardIndex <= 0}
            onClick={() => void moveBoard(activeBoard.id, activeBoardIndex - 1)}
          >
            <ArrowLeft className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label="Move board right"
            data-testid="move-board-right"
            disabled={activeBoardIndex >= sortedBoards.length - 1}
            onClick={() => void moveBoard(activeBoard.id, activeBoardIndex + 1)}
          >
            <ArrowRight className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            data-testid="delete-board"
            onClick={() => setDeleteBoardTarget(activeBoard)}
          >
            <Trash2 className="size-3.5" /> Delete
          </Button>
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragEnd={(event) => void onDragEnd(event)}>
        <SortableContext
          items={boardColumns.map((column) => `col:${column.id}`)}
          strategy={horizontalListSortingStrategy}
        >
          <div className="flex min-h-0 flex-1 items-start gap-3 overflow-x-auto p-4" data-testid="board-columns">
            {boardColumns.map((column, index) => (
              <BoardColumn
                key={column.id}
                column={column}
                index={index}
                boardColumns={boardColumns}
                cards={cardsByColumn.get(column.id) ?? []}
                columns={columns.filter((entry) => entry.boardId === activeBoard.id)}
                onEdit={openEditColumn}
                onDelete={openDeleteColumn}
                onAddCard={openCreateCard}
                onOpenCard={openEditCard}
              />
            ))}
            <div className="w-64 shrink-0">
              <Button
                type="button"
                variant="outline"
                data-testid="add-column"
                className="w-full border-dashed"
                onClick={openCreateColumn}
              >
                <Plus className="size-4" /> Add column
              </Button>
            </div>
          </div>
        </SortableContext>
      </DndContext>

      {/* Board create/edit dialog */}
      <Dialog open={boardDialog !== null} onOpenChange={(open) => !open && setBoardDialog(null)}>
        <DialogContent data-testid="board-dialog">
          <DialogHeader>
            <DialogTitle>{boardDialog?.mode === 'edit' ? 'Edit board' : 'New board'}</DialogTitle>
            <DialogDescription>
              Boards group columns and cards for this space.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1">
              <Label htmlFor="board-name-2">Board name</Label>
              <Input
                id="board-name-2"
                data-testid="board-name-input"
                value={boardName}
                onChange={(event) => setBoardName(event.target.value)}
                placeholder="Roadmap"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void submitBoard();
                }}
              />
            </div>
            <div className="grid gap-1">
              <Label>Color</Label>
              <AccentPicker value={boardColor} onChange={setBoardColor} label="Board color" />
            </div>
            {boardError && (
              <p role="alert" className="text-xs text-destructive">
                {boardError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setBoardDialog(null)}>
              Cancel
            </Button>
            <Button type="button" data-testid="save-board" onClick={() => void submitBoard()}>
              {boardDialog?.mode === 'edit' ? 'Save changes' : 'Create board'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete board dialog */}
      <Dialog
        open={deleteBoardTarget !== null}
        onOpenChange={(open) => !open && setDeleteBoardTarget(null)}
      >
        <DialogContent data-testid="delete-board-dialog">
          <DialogHeader>
            <DialogTitle>Delete board?</DialogTitle>
            <DialogDescription>
              Deleting <strong>{deleteBoardTarget?.name}</strong> removes all of its columns and
              cards. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeleteBoardTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-testid="confirm-delete-board"
              onClick={async () => {
                if (!deleteBoardTarget) return;
                await deleteBoard(deleteBoardTarget.id);
                setDeleteBoardTarget(null);
              }}
            >
              Delete board
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Column create/edit dialog */}
      <Dialog
        open={columnDialog !== null}
        onOpenChange={(open) => !open && setColumnDialog(null)}
      >
        <DialogContent data-testid="column-dialog">
          <DialogHeader>
            <DialogTitle>{columnDialog?.mode === 'edit' ? 'Rename column' : 'Add column'}</DialogTitle>
            <DialogDescription>Columns order your workflow steps.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1">
              <Label htmlFor="column-title">Column title</Label>
              <Input
                id="column-title"
                data-testid="column-title-input"
                value={columnTitle}
                onChange={(event) => setColumnTitle(event.target.value)}
                placeholder="Todo"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void submitColumn();
                }}
              />
            </div>
            {columnError && (
              <p role="alert" className="text-xs text-destructive">
                {columnError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setColumnDialog(null)}>
              Cancel
            </Button>
            <Button type="button" data-testid="save-column" onClick={() => void submitColumn()}>
              {columnDialog?.mode === 'edit' ? 'Save column' : 'Add column'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete column dialog */}
      <Dialog
        open={deleteColumnTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteColumnTarget(null);
        }}
      >
        <DialogContent data-testid="delete-column-dialog">
          <DialogHeader>
            <DialogTitle>
              {deleteColumnCardCount > 0 ? 'Delete column with cards?' : 'Delete column?'}
            </DialogTitle>
            <DialogDescription>
              {deleteColumnCardCount > 0 ? (
                <>
                  <strong>{deleteColumnTarget?.title}</strong> contains {deleteColumnCardCount}{' '}
                  card{deleteColumnCardCount === 1 ? '' : 's'}. Move them to another column or
                  explicitly delete them.
                </>
              ) : (
                <>Delete <strong>{deleteColumnTarget?.title}</strong> from this board?</>
              )}
            </DialogDescription>
          </DialogHeader>
          {deleteColumnCardCount > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="column-destination">Move cards to another column</Label>
              <Select
                id="column-destination"
                data-testid="column-move-destination"
                value={columnDeleteDestination}
                onChange={(event) => {
                  setColumnDeleteDestination(event.target.value);
                  if (event.target.value) setColumnDeleteCardsExplicitly(false);
                }}
              >
                <option value="">Choose a column…</option>
                {boardColumns
                  .filter((column) => column.id !== deleteColumnTarget?.id)
                  .map((column) => (
                    <option key={column.id} value={column.id}>
                      {column.title}
                    </option>
                  ))}
              </Select>
              <label className="flex items-start gap-2 text-xs" data-testid="delete-cards-option">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={columnDeleteCardsExplicitly}
                  onChange={(event) => {
                    setColumnDeleteCardsExplicitly(event.target.checked);
                    if (event.target.checked) setColumnDeleteDestination('');
                  }}
                />
                <span>
                  Delete the {deleteColumnCardCount} card{deleteColumnCardCount === 1 ? '' : 's'}{' '}
                  instead of moving them
                </span>
              </label>
              {columnDeleteError && (
                <p role="alert" className="text-xs text-destructive">
                  {columnDeleteError}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeleteColumnTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-testid="confirm-delete-column"
              onClick={() => void submitDeleteColumn()}
            >
              {deleteColumnCardCount > 0
                ? columnDeleteDestination
                  ? 'Move cards and delete column'
                  : columnDeleteCardsExplicitly
                    ? 'Delete column and cards'
                    : 'Delete column'
                : 'Delete column'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Card create/edit dialog */}
      <Dialog
        open={cardDialog !== null}
        onOpenChange={(open) => {
          if (!open) setCardDialog(null);
        }}
      >
        <DialogContent data-testid="card-dialog">
          <DialogHeader>
            <DialogTitle>{cardDialog?.mode === 'edit' ? 'Edit card' : 'New card'}</DialogTitle>
            <DialogDescription>
              Cards can have a title, markdown body, and labels.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1">
              <Label htmlFor="card-title">Title</Label>
              <Input
                id="card-title"
                data-testid="card-title-input"
                value={cardTitle}
                onChange={(event) => setCardTitle(event.target.value)}
                placeholder="Card title"
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="card-body">Body (markdown)</Label>
              <Textarea
                id="card-body"
                data-testid="card-body-input"
                value={cardBody}
                onChange={(event) => setCardBody(event.target.value)}
                placeholder="Details…"
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="card-labels">Labels (comma separated)</Label>
              <Input
                id="card-labels"
                data-testid="card-labels-input"
                value={cardLabels}
                onChange={(event) => setCardLabels(event.target.value)}
                placeholder="urgent, design"
              />
            </div>
            {cardError && (
              <p role="alert" className="text-xs text-destructive">
                {cardError}
              </p>
            )}
          </div>
          <DialogFooter>
            {cardDialog?.mode === 'edit' && cardDialog.card && (
              <Button
                type="button"
                variant="destructive"
                data-testid="delete-card"
                className="mr-auto"
                onClick={() => void deleteCardFromDialog()}
              >
                <Trash2 className="size-3.5" /> Delete card
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => setCardDialog(null)}>
              Cancel
            </Button>
            <Button type="button" data-testid="save-card" onClick={() => void submitCard()}>
              {cardDialog?.mode === 'edit' ? 'Save card' : 'Create card'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
