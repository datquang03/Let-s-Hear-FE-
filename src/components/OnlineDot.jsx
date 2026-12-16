export default function OnlineDot({ user }) {
  if (typeof user?.isOnline !== "boolean") return null;
  const label = user.isOnline ? "Đang trực tuyến" : "Ngoại tuyến";
  return <span role="img" aria-label={label} title={label} style={{
    display: "inline-block", width: 9, height: 9, borderRadius: "50%",
    marginInlineStart: 6, verticalAlign: "middle",
    backgroundColor: user.isOnline ? "#39d99a" : "#9693a4",
  }} />;
}
