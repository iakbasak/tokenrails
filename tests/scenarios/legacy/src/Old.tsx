export const Old = () => (
  <div>
    <button className="btn">Kaydet</button> {/* expect: ok */}
    <div style={{ marginTop: 13 }} /> {/* expect: flag */}
  </div>
)
