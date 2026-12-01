import { TicketModel } from "../ticket";

it("implements optimistic concurrency control", async () => {
  const ticket = await TicketModel.create({
    title: "concert",
    price: 5,
    userId: "123",
  });

  const first = await TicketModel.findById(ticket.id);
  const second = await TicketModel.findById(ticket.id);

  first!.set({ price: 10 });
  second!.set({ price: 15 });

  await first!.save();
  await expect(second!.save()).rejects.toThrow();
});

it("increments the version number on multiple saves", async () => {
  const ticket = await TicketModel.create({
    title: "concert",
    price: 20,
    userId: "123",
  });
  expect(ticket.version).toEqual(0);
  ticket.set({ title: "any concert" });
  await ticket.save();
  expect(ticket.version).toEqual(1);
  ticket.set({ title: "any concert 1" });
  await ticket.save();
  expect(ticket.version).toEqual(2);
});
