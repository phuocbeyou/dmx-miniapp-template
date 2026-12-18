import { useEffect, useState } from "react";
import { Link, Route, Routes, useParams } from "react-router";
import { getCustomerName, getJson, inApp, notify, scanCode } from "./platform.ts";

const API = "https://dummyjson.com/products";

interface Product {
  id: number;
  title: string;
  price: number;
  thumbnail: string;
  description: string;
}

type Load<T> = { data?: T; error?: string };

function useJson<T>(url: string): Load<T> {
  const [state, setState] = useState<Load<T>>({});
  useEffect(() => {
    let live = true;
    setState({});
    getJson<T>(url).then(
      (data) => live && setState({ data }),
      (e: unknown) => live && setState({ error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      live = false;
    };
  }, [url]);
  return state;
}

const price = (n: number) => n.toLocaleString("vi-VN", { style: "currency", currency: "USD" });

function ProductList() {
  const { data, error } = useJson<{ products: Product[] }>(`${API}?limit=20&select=title,price,thumbnail`);
  if (error) return <p role="alert">Không tải được sản phẩm: {error}</p>;
  if (!data) return <p>Đang tải sản phẩm…</p>;
  return (
    <ul className="grid">
      {data.products.map((p) => (
        <li key={p.id}>
          <Link to={`/san-pham/${p.id}`} id={`product-${p.id}`} className="card">
            <img src={p.thumbnail} alt="" width={150} height={150} loading="lazy" />
            <span className="name">{p.title}</span>
            <strong>{price(p.price)}</strong>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ProductDetail() {
  const { id } = useParams();
  const { data: p, error } = useJson<Product>(`${API}/${id}`);
  const [name, setName] = useState("");

  if (error) return <p role="alert">Không tải được sản phẩm: {error}</p>;
  if (!p) return <p>Đang tải sản phẩm…</p>;
  return (
    <article>
      <img src={p.thumbnail} alt="" width={240} height={240} />
      <h1>{p.title}</h1>
      <strong>{price(p.price)}</strong>
      <p>{p.description}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          notify(`Đã ghi nhận: ${p.title} cho ${name}`);
        }}
      >
        <label htmlFor="receiver">Người nhận</label>
        <input id="receiver" value={name} onChange={(e) => setName(e.target.value)} required />
        {inApp && (
          <button
            type="button"
            id="fill-name"
            className="secondary"
            onClick={() =>
              getCustomerName().then(
                (n) => n && setName(n),
                () => {}, // khách từ chối / chưa đăng nhập ⇒ tự gõ
              )
            }
          >
            Lấy tên từ tài khoản
          </button>
        )}
        {inApp && (
          <button
            type="button"
            id="scan-coupon"
            className="secondary"
            onClick={() => scanCode().then((code) => code && notify(`Mã giảm giá: ${code}`), () => {})}
          >
            Quét mã giảm giá
          </button>
        )}
        <button type="submit" id="order">
          Đặt mua
        </button>
      </form>
    </article>
  );
}

export function App() {
  return (
    <>
      {/* App đã có thanh tiêu đề + nút back của host. */}
      {!inApp && (
        <header>
          <Link to="/">Shop web mẫu</Link>
        </header>
      )}
      <main>
        <p id="runtime" className="badge">
          {inApp ? "Đang chạy trong super app" : "Đang chạy trên web"}
        </p>
        <Routes>
          <Route path="/" element={<ProductList />} />
          <Route path="/san-pham/:id" element={<ProductDetail />} />
          <Route path="*" element={<p>Không có trang này.</p>} />
        </Routes>
      </main>
    </>
  );
}
