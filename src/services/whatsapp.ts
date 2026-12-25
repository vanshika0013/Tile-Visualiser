/**
 * Official WhatsApp enquiry helper for SINGLA MARBLE HOUSE (Vikas Singla — Barara).
 */
export const SHOWROOM_WHATSAPP_NUMBER = '919416156375';

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${SHOWROOM_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildTileEnquiryUrl(params: {
  tileName: string;
  sizeLabel?: string;
  finish?: string;
  roomName?: string;
}): string {
  const details = [
    params.tileName,
    params.sizeLabel ? `(${params.sizeLabel})` : '',
    params.finish ? `· ${params.finish}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const roomPart = params.roomName ? ` in ${params.roomName}` : '';
  return buildWhatsAppUrl(
    `Hello Sir (Singla Marble House), I checked "${details}"${roomPart} on your Tile Visualizer and would like more details & availability.`,
  );
}
