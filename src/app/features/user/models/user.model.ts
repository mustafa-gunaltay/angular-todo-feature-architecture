/**
 * Kullanıcı bilgilerini içeren basit model
 * Category ile ilişkili kullanıcı bilgilerini tutar
 */
export interface UserInfo {
  /**
   * Kullanıcının benzersiz ID'si
   */
  id: number;

  /**
   * Kullanıcının email adresi
   */
  email: string;
}
