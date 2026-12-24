// The accuracy test score sheets (California, Illinois, Minnesota, Oklahoma), as published. Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json({
    california: loadRawLiveFile("ca-bench"),
    illinois: loadRawLiveFile("il-bench"),
    minnesota: loadRawLiveFile("mn-bench"),
    oklahoma: loadRawLiveFile("ok-bench"),
  });
}
