import type { DynamoDBBatchResponse, DynamoDBStreamEvent } from 'aws-lambda';
import { collectionEventsPublisher } from '../../data/collection-events.publisher';
import { toCollectionEvent } from './collection-event.mapper';

/**
 * Lee el stream de ctv-tbl-collections-write-<env> (solo ítems COLLECTION#, por el
 * filtro de Terraform) y publica collection.* en EventBridge. Los registros se
 * procesan en orden; ante el primer fallo se devuelve ese registro como
 * batchItemFailure, así Lambda reintenta desde ahí sin saltarse el orden.
 * Agotados los reintentos, el lote va a la cola ctv-sqs-collections-stream-dlq.
 */
export const handler = async (event: DynamoDBStreamEvent): Promise<DynamoDBBatchResponse> => {
  for (const record of event.Records) {
    const sequenceNumber = record.dynamodb?.SequenceNumber ?? '';
    try {
      const collectionEvent = toCollectionEvent(record);
      if (!collectionEvent) continue;

      const eventId = await collectionEventsPublisher.publish(collectionEvent);
      console.log(
        JSON.stringify({
          message: 'collection event published',
          detailType: collectionEvent.detailType,
          tenantId: collectionEvent.detail.tenantId,
          collectionId: collectionEvent.detail.collectionId,
          eventId,
          sequenceNumber,
        }),
      );
    } catch (error) {
      console.error(
        JSON.stringify({
          message: 'collection event publish failed',
          sequenceNumber,
          eventName: record.eventName,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return { batchItemFailures: [{ itemIdentifier: sequenceNumber }] };
    }
  }
  return { batchItemFailures: [] };
};
