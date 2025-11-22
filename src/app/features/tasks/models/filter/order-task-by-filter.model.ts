/**
 * Service Katmani Kullanimi icin
 * 
 * Task filtreleme sıralama seçenekleri
 * Backend'deki OrderTaskItemByFilter enum'ına karşılık gelir
 * 
 * Backend'de JsonSerializer kullanıldığı için enum değerleri PascalCase olarak serialize edilir
 * 
 * Örnek: Title, Description, Priority, DueDate, CompletedAt, CreatedAt, UpdatedAt, DeletedAt
 */
export enum OrderTaskItemByFilter {
  Title = 'Title',
  Description = 'Description',
  Priority = 'Priority',
  DueDate = 'DueDate',
  CompletedAt = 'CompletedAt',
  CreatedAt = 'CreatedAt',
  UpdatedAt = 'UpdatedAt',
  DeletedAt = 'DeletedAt'
}

/**
 * Sıralama yönü
 * Backend'deki OrderType enum'ına karşılık gelir
 * 
 * Backend'de JsonSerializer kullanıldığı için enum değerleri PascalCase olarak serialize edilir
 * 
 * Örnek: Ascending, Descending
 */
export enum OrderType {
  Ascending = 'Ascending',
  Descending = 'Descending'
}
