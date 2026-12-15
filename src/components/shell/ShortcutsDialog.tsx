import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useUiStore } from '@/app/stores/ui';
import { SHORTCUTS_HELP } from '@/app/shortcuts';

export default function ShortcutsDialog() {
  const open = useUiStore((state) => state.shortcutsOpen);
  const setOpen = useUiStore((state) => state.setShortcutsOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-testid="shortcuts-dialog">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            Tool and creation shortcuts are ignored while you are typing in an input or the editor.
          </DialogDescription>
        </DialogHeader>
        <table className="w-full border-collapse text-sm">
          <tbody>
            {SHORTCUTS_HELP.map((entry) => (
              <tr key={entry.keys} className="border-b border-border last:border-0">
                <td className="w-36 py-1.5 pr-3 align-top">
                  <kbd className="rounded-sm border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px]">
                    {entry.keys}
                  </kbd>
                </td>
                <td className="py-1.5 text-muted-foreground">{entry.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DialogContent>
    </Dialog>
  );
}
