import { generateAppHtml } from "@Piglet/parser/page";
import notFound from "@Piglet/libs/notfound";
import { sendBody } from "@Piglet/libs/respond";

export default async (req, res) => {
  const htmlContent = await generateAppHtml(req.url);

  if (htmlContent) {
    sendBody(req, res, htmlContent, "text/html");
  } else {
    await notFound(res, req.url);
  }
};
