import {
  BadRequestError,
  CustomError,
  ExpirationCompleteEvent,
  Listener,
  OrderStatus,
  Subjects,
} from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "./queue-group-name";
import { Message } from "node-nats-streaming";
import { OrderModel } from "../../models/orders";
import { OrderCancelledPublisher } from "../publishers/order-cancelled-publisher";

export class ExpirationCompleteListener extends Listener<ExpirationCompleteEvent> {
  subject: Subjects.ExpirationComplete = Subjects.ExpirationComplete;
  queueGroupName: string = QUEUE_GROUP_NAME;
  async onMessage(data: { orderId: string }, msg: Message): Promise<void> {
    const order = await OrderModel.findById(data.orderId).populate("ticket");
    if (!order) throw new Error("Order not found");
    if (
      order.status == OrderStatus.Complete ||
      order.status == OrderStatus.Cancelled
    )
      msg.ack();

    order.set({ status: OrderStatus.Cancelled });
    await order.save();

    await new OrderCancelledPublisher(this.client).publish({
      id: order.id,
      version: order.get("version"),
      ticket: { id: order.ticket.id.toString() },
    });

    msg.ack();
  }
}
