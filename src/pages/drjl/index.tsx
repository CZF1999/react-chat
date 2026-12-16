import { MapContainer, TileLayer} from "react-leaflet";
import "leaflet/dist/leaflet.css";

/** @interview Q52 | 地图可视化入门对照（Leaflet）· react-interview-prep.md */
const drjl = () => {
  return (
    <MapContainer
      center={[39.9042, 116.4074]} // 类型自动推断为 LatLngTuple
      zoom={13}
      style={{ height: "100vh", width: "100%" }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
      />
    </MapContainer>
  );
};

export default drjl;
