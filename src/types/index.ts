export type ActiveModule =
  | 'photo'
  | 'video'
  | 'pdf'
  | 'document'
  | 'qr';

export interface ModuleInfo {
  id: ActiveModule;
  label: string;
  description: string;
  iconName: string;
  isPrimary?: boolean;
}
