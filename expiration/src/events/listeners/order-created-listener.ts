import { Message } from "node-nats-streaming";
import { Listener, OrderCreatedEvent, Subjects } from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "../queue-group-names";
import { expirationQueue } from "../../queues/expiration-queue";
export class OrderCreatedListener extends Listener<OrderCreatedEvent> {
  subject: Subjects.OrderCreated = Subjects.OrderCreated;
  queueGroupName = QUEUE_GROUP_NAME;

  async onMessage(data: OrderCreatedEvent["data"], msg: Message) {
    const delay = 30000;
    console.log("Waiting this many milliseconds to process the job:", delay);

    await expirationQueue.add({ orderId: data.id }, { delay });
    msg.ack();
  }
}
