export type ActiveModule =
  | 'video'
  | 'photo'
  | 'pdf'
  | 'document'
  | 'spreadsheet'
  | 'utilities';

export interface ModuleInfo {
  id: ActiveModule;
  label: string;
  description: string;
  iconName: string;
  badge?: string;
}
