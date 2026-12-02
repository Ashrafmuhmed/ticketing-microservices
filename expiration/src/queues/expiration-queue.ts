import Queue from "bull";
import { ExpirationCompletePublisher } from "../events/publishers/expiration-complete";
import { natsWrapper } from "../nats-wrapper";

interface Payload {
  orderId: string;
}

const expirationQueue = new Queue<Payload>("order:expiration", {
  redis: {
    host: process.env.REDIS_HOST,
  },
});

expirationQueue.process(async (job) => {
  await new ExpirationCompletePublisher(natsWrapper.client).publish({
    orderId: job.data.orderId,
  });
  console.log("this order has timeout!", job.data.orderId);
});

export { expirationQueue };
