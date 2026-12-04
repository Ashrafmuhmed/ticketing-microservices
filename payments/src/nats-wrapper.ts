import nats, { Stan } from "node-nats-streaming";

class NatsWrapper {
  private _client?: Stan;

  get client(){
    if(!this._client)
        throw new Error('Cant connect to nats client');
    return this._client;
  }

  async connect(clusterId: string, clientId: string, url: string):Promise<void> {
    this._client = await nats.connect(clusterId, clientId, { url });
    return new Promise((resolve, reject) => {
      this._client!.on("connect", () => {
        console.log("Connect to Nats");
        resolve();
      });
      this._client!.on("error", (err) => {
        reject(err);
      });
    });
  }
}

export const natsWrapper = new NatsWrapper();