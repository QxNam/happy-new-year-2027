export type SceneId = "saigon" | "hanoi";
export type WishTone = "warm" | "playful" | "formal";

export interface WishCardData {
  message: string;
  to: string;
  tone: WishTone;
  scene: SceneId;
}

export const TONE_OPTIONS: ReadonlyArray<{ value: WishTone; label: string; description: string }> = [
  { value: "warm", label: "Ấm áp", description: "Chân thành, gần gũi" },
  { value: "playful", label: "Vui nhộn", description: "Tươi trẻ, dí dỏm" },
  { value: "formal", label: "Trang trọng", description: "Lịch sự, ý nghĩa" },
];

export const WISH_TEMPLATES: Record<WishTone, ReadonlyArray<string>> = {
  warm: [
    "Chúc năm 2027 có thật nhiều bình an, đủ niềm vui để mỉm cười mỗi ngày và đủ thời gian bên những người mình thương.",
    "Mong năm mới mang đến những buổi sáng nhẹ lòng, những bữa cơm đông đủ và thật nhiều khoảnh khắc đáng nhớ.",
    "Chúc năm 2027 mỗi ngày đều nở một niềm vui nhỏ, còn những ước mong lớn dần hóa thành hiện thực.",
    "Cầu chúc gia đình luôn khỏe mạnh, ấm êm và mọi hành trình trong năm mới đều thuận buồm xuôi gió.",
    "Năm mới sang, chúc những điều tốt đẹp nhất sẽ ghé thăm, xua tan mệt mỏi và sưởi ấm từng ngày sắp tới.",
    "Chúc luôn giữ được ngọn lửa nhiệt huyết trong tim, sự dịu dàng trong ánh mắt và thật nhiều bình yên bên cạnh.",
    "Mong 365 ngày của năm 2027 đều ngập tràn tiếng cười, những cái ôm ấm áp và những bất ngờ ngọt ngào.",
    "Chúc năm mới an nhiên giữa bộn bề, gặp được người thương quý và luôn tự tin trên con đường đã chọn.",
    "Gửi theo ánh pháo hoa đêm giao thừa lời chúc sức khỏe dồi dào, tâm trí thảnh thơi và trái tim luôn tràn đầy hy vọng.",
    "Chúc năm 2027 đi đến đâu cũng gặp ánh nắng hiền hòa, làm gì cũng có người đồng hành sẻ chia.",
  ],
  playful: [
    "Chúc 2027 đầy tiếng cười, đầy món ngon, đầy pin điện thoại và luôn đầy lịch hẹn với những người đáng yêu.",
    "Năm mới chúc may mắn đến nhanh như pháo hoa, còn chuyện buồn bay xa trước khi kịp đếm tới ba.",
    "Chúc 2027 ví dày hơn, ngủ ngon hơn, công việc nhẹ như lông hồng và mở mắt ra là có lý do ăn mừng.",
    "Mong năm mới tiền vào như nước sông Sài Gòn, niềm vui rực rỡ như pháo hoa Hồ Gươm và đồ ăn lúc nào cũng ngon.",
    "Chúc 2027 deadline tự tránh xa, sếp hiền như bụt, bạn bè rủ đi chơi là có mặt ngay.",
    "Năm mới chúc sức khỏe dẻo dai như pin mới sạc đầy, tinh thần phơi phới từ tháng Giêng tới hết tháng Chạp.",
    "Chúc 2027 gặp toàn chuyện vui bất thình lình, đi đâu cũng gặp kèo thơm và chụp ảnh góc nào cũng ăn hình.",
    "Mong năm mới bụng luôn no, túi luôn đầy, đầu óc luôn nhẹ và nụ cười luôn tươi hơn hoa xuân.",
    "Chúc mọi dự định trong năm 2027 đều chạy mượt không lag, không bug, thành công rực rỡ ngay từ lần đầu.",
    "Năm mới chúc ngủ đủ giấc, uống đủ nước, yêu thương đủ đầy và tận hưởng thật trọn vẹn từng chuyến đi.",
  ],
  formal: [
    "Kính chúc năm 2027 dồi dào sức khỏe, gia đình bình an và mọi dự định đều gặt hái thành công rực rỡ.",
    "Nhân dịp năm mới, xin gửi lời chúc an khang thịnh vượng, hạnh phúc viên mãn và nhiều thành tựu nổi bật.",
    "Chúc một năm 2027 vững bước trên mọi hành trình, mở ra nhiều cơ hội mới và trọn vẹn trong từng khoảnh khắc sum vầy.",
    "Kính chúc sức khỏe trường tồn, sự nghiệp hanh thông và gia đạo luôn êm ấm trong năm mới 2027.",
    "Mừng xuân mới 2027, trân trọng gửi lời chúc vạn sự như ý, tài lộc dồi dào và bình an đến mọi nhà.",
    "Chúc năm mới mang lại nguồn năng lượng tích cực, trí tuệ sáng suốt và những bước tiến vững chắc trong sự nghiệp.",
    "Nhân khoảnh khắc giao thừa thiêng liêng, kính chúc vạn sự cát tường, tâm an trí sáng và phúc lộc song toàn.",
    "Trân trọng chúc năm 2027 thuận lợi trong công việc, hài hòa trong cuộc sống và đong đầy niềm vui bên gia đình.",
    "Kính chúc một năm mới khởi sắc, mọi kế hoạch đều thành công đúng kỳ vọng và luôn tràn đầy nhiệt huyết.",
    "Mừng năm mới 2027, xin chúc bình an song hành cùng thịnh vượng trên từng chặng đường phía trước.",
  ],
};

export const MAX_RECIPIENT_LENGTH = 42;
export const MAX_WISH_LENGTH = 180;

export function isValidTone(value: unknown): value is WishTone {
  return value === "warm" || value === "playful" || value === "formal";
}

export function isValidScene(value: unknown): value is SceneId {
  return value === "saigon" || value === "hanoi";
}

export function formatWishGreeting(to: string, tone: WishTone): string {
  const clean = to.trim();
  if (!clean) return "";
  if (tone === "formal") return `Kính gửi ${clean}`;
  if (tone === "playful") return `Này ${clean} ơi,`;
  return `Gửi ${clean}`;
}

export function pickRandomWish(
  tone: WishTone,
  excludeMessage?: string,
  randomFn: () => number = Math.random
): string {
  const pool = WISH_TEMPLATES[tone];
  const candidates = excludeMessage ? pool.filter((item) => item !== excludeMessage) : pool;
  const list = candidates.length > 0 ? candidates : pool;
  const index = Math.floor(Math.max(0, Math.min(0.999999, randomFn())) * list.length);
  return list[index];
}

export function getSuggestedWishes(tone: WishTone, recipient: string, count = 3): string[] {
  const pool = WISH_TEMPLATES[tone];
  const clean = recipient.trim();
  return pool.slice(0, count).map((wish) => {
    if (!clean) return wish;
    const prefix = tone === "formal" ? `Kính gửi ${clean}, ` : `Gửi ${clean}, `;
    const lowered = wish.charAt(0).toLowerCase() + wish.slice(1);
    const combined = prefix + lowered;
    return combined.length <= MAX_WISH_LENGTH ? combined : wish;
  });
}

export function validateWishInput(message: string, to: string): string | null {
  const trimmedMessage = message.trim();
  if (!trimmedMessage) {
    return "Hãy nhập hoặc chọn một lời chúc trước khi gửi.";
  }
  if (trimmedMessage.length > MAX_WISH_LENGTH) {
    return `Lời chúc tối đa ${MAX_WISH_LENGTH} ký tự.`;
  }
  if (to.trim().length > MAX_RECIPIENT_LENGTH) {
    return `Tên người nhận tối đa ${MAX_RECIPIENT_LENGTH} ký tự.`;
  }
  return null;
}

export function buildShareUrl(baseUrl: string, wish: WishCardData): string {
  const url = new URL(baseUrl);
  const params = new URLSearchParams({
    wish: wish.message.trim(),
    to: wish.to.trim(),
    tone: wish.tone,
    scene: wish.scene,
  });
  url.hash = params.toString();
  return url.href;
}

export function readSharedWish(hash: string): WishCardData | null {
  const cleanHash = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!cleanHash) return null;
  const params = new URLSearchParams(cleanHash);
  const message = (params.get("wish") || "").trim();
  const to = (params.get("to") || "").trim();
  const tone = params.get("tone");
  const scene = params.get("scene");

  if (!message || message.length > MAX_WISH_LENGTH || to.length > MAX_RECIPIENT_LENGTH) {
    return null;
  }

  return {
    message,
    to,
    tone: isValidTone(tone) ? tone : "warm",
    scene: isValidScene(scene) ? scene : "saigon",
  };
}
