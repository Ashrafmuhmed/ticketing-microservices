import { body } from "express-validator";
import { isValidObjectId } from "mongoose";

export const createOrderValidator = [
  body("ticketId")
    .notEmpty()
    .custom((input: string) => isValidObjectId(input))
    .withMessage("TicketId must be provided"),
];