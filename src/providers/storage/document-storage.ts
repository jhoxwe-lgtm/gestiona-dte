export interface DocumentStorage {
  put(key: string, data: Uint8Array): Promise<void>
  get(key: string): Promise<Uint8Array>
  exists(key: string): Promise<boolean>
}
