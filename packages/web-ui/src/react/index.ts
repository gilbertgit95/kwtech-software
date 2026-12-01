/**
 * @kwtech/web-ui/react — the React components.
 *
 * Separate from the package root on purpose. The root is the palettes and the
 * headless runtime and has ZERO runtime dependencies, so a build script, a test
 * or a non-React consumer can import it freely. Everything here needs Radix,
 * lucide and the class helpers, which are declared as OPTIONAL peers — an app
 * that never imports this subpath never installs them.
 *
 * ⚠ NAMED re-exports, never `export *`. Half of this barrel is `'use client'`,
 * and a Next app replaces such a module with a client-reference proxy that does
 * not answer the `for...in` enumeration `export *` compiles to — the re-export
 * then yields nothing and fails at render with "Element type is invalid",
 * pointing nowhere near this file. See packages/module-auth/src/react/index.ts,
 * where that cost a debugging session.
 */

export { BottomSheet, type BottomSheetProps, BottomSheetRow } from './bottom-sheet.js';
export {
  addDays,
  type CalendarCell,
  type CalendarDay,
  type CalendarMonth,
  calendarKeyMove,
  longDayLabel,
  monthCells,
  monthLabel,
  monthOf,
  shiftMonth,
  shortDayLabel,
  WEEKDAY_LABELS,
} from './calendar.js';
export { ConfirmDialog, type ConfirmDialogProps } from './confirm-dialog.js';
export { ContactPicker, type ContactPickerAdding, type ContactPickerProps } from './contact-picker.js';
export {
  CONTACT_PICKER_PERSONAL,
  CONTACT_PICKER_REACH_KINDS,
  type ContactPickerDetail,
  type ContactPickerDraft,
  type ContactPickerDuplicate,
  type ContactPickerEntry,
  type ContactPickerGroup,
  type ContactPickerValue,
  chosenDetail,
  contactInitials,
  draftFromSearch,
  entryChip,
  entryHint,
  highlightParts,
  reachDetails,
} from './contact-picker-rules.js';
export {
  DataGrid,
  type DataGridColumn,
  type DataGridProps,
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
} from './data-grid.js';
export { DatePicker } from './date-picker.js';
export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu.js';
export { ExportDialog, type ExportDialogProps } from './export-dialog.js';
export {
  type IconOption,
  IconPicker,
  type IconPickerProps,
  IconSetProvider,
  useIconSet,
} from './icon-picker.js';
export { ImportWizard, type ImportWizardProps } from './import-wizard.js';
export { ListDrawer, type ListDrawerStep } from './list-drawer.js';
export {
  focusFirstListItem,
  LIST_ATTRIBUTE,
  LIST_ITEM,
  LIST_ITEM_ATTRIBUTE,
  LIST_KEYS,
  type ListMove,
  nextListIndex,
  onListKeyDown,
  searchIntoList,
} from './list-keys.js';
export { type ListNeighbours, listNeighbours } from './list-neighbours.js';
export { MultiSelect, type MultiSelectProps } from './multi-select.js';
export { Popover, type PopoverCloseReason } from './popover.js';
export {
  POPOVER_EDGE_PX,
  POPOVER_GAP_PX,
  type PopoverAlign,
  type PopoverAnchor,
  type PopoverPlacement,
  type PopoverSize,
  popoverPlacement,
} from './popover-placement.js';
export { PRINTER_MENU_SELECT_CLASS, PrinterMenu, type PrinterMenuProps } from './printer-menu.js';
export {
  chosenSettings,
  type PrinterMenuPrinter,
  type PrinterMenuSetting,
  printersByComputer,
  settingChoices,
} from './printer-menu-rules.js';
export { QrCode } from './qr-code.js';
export { ResizeGrip, type ResizeGripProps } from './resize-grip.js';
export { StatusBar, type StatusBarMessage, type StatusBarProps } from './status-bar.js';
export { type ThemeMode, ThemeSwitcher, type ThemeSwitcherProps } from './theme-switcher.js';
export { TOOLTIP_DELAY_MS, Tooltip, type TooltipProps, type TooltipTriggerProps } from './tooltip.js';
export {
  TOOLTIP_GAP_PX,
  type TooltipAlign,
  type TooltipAnchor,
  type TooltipPosition,
  type TooltipSide,
  tooltipPosition,
} from './tooltip-position.js';
export { TreeSelect, type TreeSelectNode, type TreeSelectProps } from './tree-select.js';
export { useDebouncedValue } from './use-debounced-value.js';
export { cn } from './utils.js';
export {
  downloadWorkbook,
  readWorkbook,
  type WorkbookSheetInput,
  type WriteWorkbookInput,
  writeWorkbook,
} from './workbook.js';
export {
  checkWorkbookFile,
  columnLetter,
  type ImportWizardCounts,
  type ImportWizardMode,
  type ImportWizardOutcome,
  type ImportWizardPreview,
  type ImportWizardProblem,
  type ImportWizardSheet,
  importBlocker,
  importButtonLabel,
  importSummary,
  importTotals,
  problemPlace,
  WORKBOOK_MAX_BYTES,
  WORKBOOK_MAX_ROWS,
  WORKBOOK_PREPARED_ROWS,
  type WorkbookColumn,
  type WorkbookReading,
  type WorkbookRow,
  type WorkbookSheet,
  type WorkbookTab,
  type WorkbookValue,
  workbookCell,
  workbookDropdown,
  workbookFileName,
} from './workbook-rules.js';
