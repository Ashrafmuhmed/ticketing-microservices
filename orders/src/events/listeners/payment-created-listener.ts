import { Message } from "node-nats-streaming";
import {
  Listener,
  OrderStatus,
  PaymentCreatedEvent,
  Subjects,
} from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "./queue-group-name";
import { OrderModel } from "../../models/orders";

export class PaymentCreatedListener extends Listener<PaymentCreatedEvent> {
  subject: Subjects.PaymentCreated = Subjects.PaymentCreated;
  queueGroupName = QUEUE_GROUP_NAME;

  async onMessage(data: PaymentCreatedEvent["data"], msg: Message) {
    const order = await OrderModel.findById(data.orderId);
    if (!order) throw new Error("Order not found");

    if (order.status === OrderStatus.Complete) {
      msg.ack();
      return;
    }

    order.set({ status: OrderStatus.Complete });
    await order.save();

    msg.ack();
  }
}
