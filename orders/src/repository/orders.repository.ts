import { Schema } from "mongoose";
import { OrderModel } from "../models/orders";
import { OrderStatus } from "../types/order-status";
import { BadRequestError } from "@ashraf.tickets/common";

export const OrdersRepository = {
  async isTicketReserved(ticketId: string) {
    return (await OrderModel.exists({
      ticket: ticketId,
      status: { $nin: [OrderStatus.Cancelled] },
    }));
  },
};
