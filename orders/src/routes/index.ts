import { Request, Response, Router } from "express";
import {
  BadRequestError,
  NotAuthorizedError,
  NotFoundError,
  requireAuth,
} from "@ashraf.tickets/common";
import { createOrderValidator } from "../validators";
import { TicketModel } from "../models/tickets";
import { OrderStatus } from "../types/order-status";
import { OrderModel } from "../models/orders";
import { OrdersRepository } from "../repository/orders.repository";
import { isValidObjectId } from "mongoose";
import { OrderCreatedPublisher } from "../events/publishers/order-created-publisher";
import { natsWrapper } from "../nats-wrapper";
import { OrderCancelledPublisher } from "../events/publishers/order-cancelled-publisher";
const router = Router();
const EXPIRATION_WINDOW_SECONDS = 15 * 60;

router.get("", requireAuth, async (req: Request, res: Response) => {
  const orders = await OrderModel.find({
    userId: req.currentUser!.id,
  }).populate("ticket");
  res.send(orders);
});

router.get(
  "/:orderId",
  requireAuth,
  async (req: Request<{ orderId: string }>, res: Response) => {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) throw new NotFoundError("order not found");

    const order = await OrderModel.findById(orderId).populate("ticket");
    if (!order) throw new NotFoundError("order not found");
    if (order.userId !== req.currentUser!.id) throw new NotAuthorizedError();

    res.send(order);
  },
);

router.post(
  "",
  requireAuth,
  createOrderValidator,
  async (req: Request, res: Response) => {
    const { ticketId } = req.body;
    const ticket = await TicketModel.findById(ticketId);
    if (!ticket) throw new NotFoundError("ticket not found");

    if (await OrdersRepository.isTicketReserved(ticket.id))
      throw new BadRequestError("Ticket is already reserved");

    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + EXPIRATION_WINDOW_SECONDS);

    const order = await OrderModel.create({
      userId: req.currentUser!.id,
      status: OrderStatus.Created,
      expiresAt,
      ticket: ticket.id,
    });
    await order.populate("ticket");

    await new OrderCreatedPublisher(natsWrapper.client).publish({
      id: order.id,
      version: order.version,
      status: order.status,
      userId: order.userId,
      expiresAt: order.expiresAt!.toISOString(),
      ticket: {
        id: ticket.id,
        price: ticket.price,
      },
    });

    res.status(201).send(order);
  },
);

router.delete(
  "/:orderId",
  requireAuth,
  async (req: Request<{ orderId: string }>, res: Response) => {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) throw new NotFoundError("order not found");

    const order = await OrderModel.findById(orderId).populate("ticket");
    if (!order) throw new NotFoundError("order not found");
    if (order.userId !== req.currentUser!.id) throw new NotAuthorizedError();

    order.status = OrderStatus.Cancelled;
    await order.save();

    await new OrderCancelledPublisher(natsWrapper.client).publish({
      id: order.id,
      version: order.version,
      ticket: { id: order.ticket.id.toString() },
    });

    res.status(204).send(order);
  },
);

export { router as ordersRouter };
