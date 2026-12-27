import { getRoom, roomAction } from '../../../../server/room/service.js';
import { handle, bodyFrom, codeFrom, tokenFrom } from '../../../../server/room/http.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  return handle(async () => getRoom(codeFrom((await context.params).code), tokenFrom(request)));
}
export async function POST(request, context) {
  return handle(async () => roomAction(codeFrom((await context.params).code), tokenFrom(request), await bodyFrom(request)));
}
