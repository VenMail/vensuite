export function retainUndeletedTrash<T extends { id?: string }>(items: T[], deletedIds: string[]): T[];
