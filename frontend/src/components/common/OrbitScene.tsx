import { useEffect, useRef } from "react";
import { Code2, PenTool, ChartNoAxesCombined } from "lucide-react";
import leila from "../../assets/leila.jpg";
import jad from "../../assets/jad.jpg";
import mariam from "../../assets/mariam.jpg";

// Project a rippled latitude mesh onto the visible hemisphere once.
// The browser composites the orbital motion independently of the mesh.
function Sphere() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 800, 800);
    for (let row = -95; row <= 95; row++) {
      const lat = (row * Math.PI) / 192;
      for (let i = 0; i < 380; i++) {
        const lng = (i * Math.PI) / 380 - Math.PI / 2;
        const wave =
          Math.sin(4 * lng + 3 * lat) + 0.45 * Math.cos(9 * lng - 5 * lat);
        const phi = lat + 0.15 * wave * Math.cos(lat);
        const x = Math.sin(lng) * Math.cos(phi),
          y = Math.sin(phi);
        const light = (1 + Math.sin(12 * lat + wave)) / 2;
        ctx.fillStyle = "rgba(152,255,244," + (0.16 + 0.58 * light) + ")";
        const size = 1.25 + light * 1.65;
        ctx.fillRect(400 + x * 398, 400 + y * 398, size, size);
      }
    }
  }, []);
  return <canvas ref={ref} width="800" height="800" className="sphere" />;
}

export function OrbitScene({ compact = false }: { compact?: boolean }) {
  return (
    <div className="scene" aria-hidden="true">
      {Array.from({ length: 72 }, (_, i) => (
        <i
          className="dust"
          key={i}
          style={{
            left: ((i * 71) % 101) + "%",
            top: ((i * i * 13) % 103) + "%",
            animationDelay: -i * 0.37 + "s",
          }}
        />
      ))}
      <Sphere />
      {[0, 1, 2].map((i) => (
        <div className={"trail t" + i} key={i}>
          <i />
          <i />
        </div>
      ))}
      {!compact && (
        <>
          <div className="skill-orbit">
            {[Code2, PenTool, ChartNoAxesCombined].map((Icon, i) => (
              <span key={i}>
                <Icon size={20} />
              </span>
            ))}
          </div>
          <div className="satellite design">
            <img src={leila} alt="" />
            <div>
              UI/UX design<small>Product interfaces</small>
            </div>
          </div>
          <div className="satellite dev">
            <img src={jad} alt="" />
            <div>
              Development<small>Web applications</small>
            </div>
          </div>
          <div className="satellite data">
            <img src={mariam} alt="" />
            <div>
              Data analysis<small>Business insights</small>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
