import { Message } from "node-nats-streaming";
import { Listener, OrderCreatedEvent, Subjects } from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "./queue-group-name";
import { OrderModel } from "../../models/order";

export class OrderCreatedListener extends Listener<OrderCreatedEvent> {
  subject: Subjects.OrderCreated = Subjects.OrderCreated;
  queueGroupName = QUEUE_GROUP_NAME;

  async onMessage(data: OrderCreatedEvent["data"], msg: Message) {
    await OrderModel.updateOne(
      { _id: data.id },
      {
        $setOnInsert: {
          price: data.ticket.price,
          status: data.status,
          userId: data.userId,
          version: data.version,
        },
      },
      { upsert: true },
    );
    msg.ack();
  }
}
