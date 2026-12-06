/**
 * Failure while loading market data. `status` is the HTTP status the API should answer with
 * (404 for unknown symbols, 502 for upstream failures). `transient` marks failures worth one retry.
 */
export class DataError extends Error {
  status: number
  transient: boolean
  constructor(status: number, message: string, transient = false) {
    super(message)
    this.name = 'DataError'
    this.status = status
    this.transient = transient
  }
}
