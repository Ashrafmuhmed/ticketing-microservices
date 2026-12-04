import { Message } from "node-nats-streaming";
import {
  Listener,
  OrderCancelledEvent,
  OrderStatus,
  Subjects,
} from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "./queue-group-name";
import { OrderModel } from "../../models/order";

export class OrderCancelledListener extends Listener<OrderCancelledEvent> {
  subject: Subjects.OrderCancelled = Subjects.OrderCancelled;
  queueGroupName = QUEUE_GROUP_NAME;

  async onMessage(data: OrderCancelledEvent["data"], msg: Message) {
    const updated = await OrderModel.findOneAndUpdate(
      { _id: data.id, version: data.version - 1 },
      { $set: { status: OrderStatus.Cancelled, version: data.version } },
    );

    if (!updated) {
      const already = await OrderModel.exists({
        _id: data.id,
        version: { $gte: data.version },
      });
      if (!already) throw new Error("Order not found or out of order");
    }

    msg.ack();
  }
}
