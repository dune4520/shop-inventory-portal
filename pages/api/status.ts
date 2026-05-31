import type { NextApiRequest, NextApiResponse } from "next";

type StatusResponse = {
  ok: boolean;
  service: string;
  router: "pages";
};

export default function handler(
  _request: NextApiRequest,
  response: NextApiResponse<StatusResponse>
) {
  response.status(200).json({
    ok: true,
    service: "body-shop-inventory-portal",
    router: "pages"
  });
}
