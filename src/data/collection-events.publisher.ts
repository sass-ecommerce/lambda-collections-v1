import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import type { CollectionEvent } from '../models/collection-event';
import { config } from '../shared/config';

/** Source de los eventos collection.* en el bus (regla ctv-rule-collections-<env>). */
export const COLLECTION_EVENT_SOURCE = 'ctv.collections';

export interface CollectionEventsPublisher {
  /** Publica un evento; lanza si EventBridge lo rechaza. Devuelve el id del evento. */
  publish(event: CollectionEvent): Promise<string | undefined>;
}

class EventBridgeCollectionEventsPublisher implements CollectionEventsPublisher {
  private client?: EventBridgeClient;

  async publish(event: CollectionEvent): Promise<string | undefined> {
    this.client ??= new EventBridgeClient({ region: config.region });
    const response = await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: config.eventBusArn,
            Source: COLLECTION_EVENT_SOURCE,
            DetailType: event.detailType,
            Detail: JSON.stringify(event.detail),
          },
        ],
      }),
    );

    if (response.FailedEntryCount && response.FailedEntryCount > 0) {
      const entry = response.Entries?.[0];
      throw new Error(
        `EventBridge rejected ${event.detailType}: ${entry?.ErrorCode} ${entry?.ErrorMessage}`,
      );
    }
    return response.Entries?.[0]?.EventId;
  }
}

export const collectionEventsPublisher: CollectionEventsPublisher =
  new EventBridgeCollectionEventsPublisher();
