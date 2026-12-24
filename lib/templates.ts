/**
 * 言葉と見た目を組み合わせた見本。
 * トップでは見本として並べ、エディターでは打った文字に見た目だけを当てる。
 */

export type EmojiLook = {
	fontFamily: string;
	fontWeight: string;
	/** 単色かグラデーション（serializeTextColor の形式） */
	textColor: string;
	/** 空文字は透明背景 */
	backgroundColor: string;
};

export type EmojiTextTemplate = EmojiLook & {
	id: string;
	/** 読み上げや説明に使う名前 */
	label: string;
	text: string;
};

export const EMOJI_TEMPLATES: EmojiTextTemplate[] = [
	{
		id: "kusa",
		label: "草",
		text: "草",
		fontFamily: "Dela Gothic One",
		fontWeight: "700",
		textColor: "#16a34a",
		backgroundColor: "",
	},
	{
		id: "kami",
		label: "神",
		text: "神",
		fontFamily: "Zen Antique",
		fontWeight: "900",
		textColor: "#f59e0b",
		backgroundColor: "",
	},
	{
		id: "otsukare",
		label: "おつかれさま",
		text: "おつ\nかれ",
		fontFamily: "Hachi Maru Pop",
		fontWeight: "700",
		textColor: "#db2777",
		backgroundColor: "",
	},
	{
		id: "ryokai",
		label: "了解",
		text: "了解",
		fontFamily: "Noto Sans JP",
		fontWeight: "900",
		textColor: "#ffffff",
		backgroundColor: "#2563eb",
	},
	{
		id: "kansha",
		label: "感謝",
		text: "感謝",
		fontFamily: "Noto Serif JP",
		fontWeight: "700",
		textColor: "#dc2626",
		backgroundColor: "",
	},
	{
		id: "iwai",
		label: "祝",
		text: "祝",
		fontFamily: "Zen Antique",
		fontWeight: "900",
		textColor: "#ffffff",
		backgroundColor: "#dc2626",
	},
	{
		id: "saikou",
		label: "最高",
		text: "最高",
		fontFamily: "RocknRoll One",
		fontWeight: "700",
		textColor: "#7c3aed",
		backgroundColor: "",
	},
	{
		id: "tasukaru",
		label: "助かる",
		text: "助か\nる",
		fontFamily: "Kosugi Maru",
		fontWeight: "700",
		textColor: "#0891b2",
		backgroundColor: "",
	},
	{
		id: "sasuga",
		label: "さすが",
		text: "さす\nが",
		fontFamily: "M PLUS Rounded 1c",
		fontWeight: "900",
		textColor: "#ea580c",
		backgroundColor: "",
	},
	{
		id: "naruhodo",
		label: "なるほど",
		text: "なる\nほど",
		fontFamily: "Zen Maru Gothic",
		fontWeight: "700",
		textColor: "#059669",
		backgroundColor: "",
	},
	{
		id: "yusho",
		label: "優勝",
		text: "優勝",
		fontFamily: "Reggae One",
		fontWeight: "400",
		textColor: "gradient:vertical:#f59e0b:#dc2626",
		backgroundColor: "",
	},
	{
		id: "kakunin",
		label: "確認中",
		text: "確認\n中",
		fontFamily: "Zen Kaku Gothic New",
		fontWeight: "900",
		textColor: "#ffd028",
		backgroundColor: "#1a1a1a",
	},
];

export function findTemplate(id: string): EmojiTextTemplate | undefined {
	return EMOJI_TEMPLATES.find((t) => t.id === id);
}
