"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Heart, Instagram, Menu, Minus, Plus, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, Truck, UserRound, X } from "lucide-react";
import { imageUrl, money, products as seedProducts, type Product } from "@/lib/products";
import { supabase } from "@/lib/supabase";

type CartLine = { product: Product; qty: number; size: string };
type Notice = { title: string; body: string };

const orderSeed = [
  { id: "KC-24031", person: "Nusrat Jahan", product: "Mrittika wrap blouse", date: "Today · 10:42 AM", amount: 4850, status: "Processing" },
  { id: "KC-24030", person: "Ariyan Rahman", product: "Megh tailored jacket", date: "Today · 9:18 AM", amount: 8900, status: "Packed" },
  { id: "KC-24029", person: "Sohana Karim", product: "Noboborsho silk sari", date: "Yesterday", amount: 12800, status: "Shipped" },
  { id: "KC-24028", person: "Mahir Ahmed", product: "Bhor linen overshirt", date: "Yesterday", amount: 6200, status: "Delivered" },
];

export function Storefront({ view = "home" }: { view?: "home" | "shop" }) {
  const [products, setProducts] = useState(seedProducts);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [category, setCategory] = useState("All pieces");
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<"cart" | "account" | "checkout" | "product" | "info" | null>(null);
  const [info, setInfo] = useState<Notice>({ title: "", body: "" });
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-up");
  const [userName, setUserName] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [coupon, setCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [sort, setSort] = useState("Featured");
  const [selectedSize, setSelectedSize] = useState("M");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [orders, setOrders] = useState(orderSeed);
  const heroRef = useRef<HTMLDivElement>(null);
  const totalCount = cart.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = cart.reduce((sum, line) => sum + line.qty * line.product.price, 0);
  const total = Math.max(0, subtotal - discount);

  useEffect(() => {
    if (view !== "shop") return;
    const params = new URLSearchParams(window.location.search);
    const requestedCategory = params.get("category");
    if (requestedCategory && ["Women", "Men", "Objects"].includes(requestedCategory)) setCategory(requestedCategory);
    if (params.get("focus") === "search") window.setTimeout(() => document.getElementById("product-search")?.focus(), 80);
  }, [view]);

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem("kapur-chupur-cart");
      if (savedCart) setCart(JSON.parse(savedCart) as CartLine[]);
    } catch {
      window.localStorage.removeItem("kapur-chupur-cart");
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("kapur-chupur-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    let previousY = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      if (mobileMenu || currentY < 96) setHeaderHidden(false);
      else if (currentY > previousY + 4) setHeaderHidden(true);
      else if (currentY < previousY - 4) setHeaderHidden(false);
      previousY = currentY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileMenu]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let alive = true;
    client.from("products").select("id,name,category,price,old_price,image,tone,tag,stock,rating").eq("active", true).then(({ data }) => {
      if (alive && data?.length) setProducts(data.map((p) => ({ ...p, category: p.category as Product["category"], oldPrice: p.old_price ?? undefined })));
    });
    client.auth.getUser().then(({ data }) => {
      const user = data.user;
      if (user) {
        setEmail(user.email ?? ""); setUserName(user.user_metadata?.name ?? user.email?.split("@")[0] ?? "");
        client.from("orders").select("id,customer_name,status,total,created_at,order_items(product_name)").order("created_at", { ascending: false }).limit(10).then(({ data: recent }) => {
          if (alive) setOrders((recent ?? []).map((o) => ({ id: o.id, person: o.customer_name, product: ((o.order_items ?? []) as { product_name: string }[]).map((line) => line.product_name).join(", "), date: new Date(o.created_at).toLocaleString(), amount: o.total, status: o.status })));
        });
      }
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let ctx: { revert: () => void } | undefined;
    import("gsap").then(({ gsap }) => {
      if (!heroRef.current) return;
      ctx = gsap.context(() => {
        gsap.fromTo(".hero-copy > *", { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .8, stagger: .12, ease: "power3.out" });
        gsap.fromTo(".hero-sculpture", { y: 25, rotate: -2, opacity: 0 }, { y: 0, rotate: 0, opacity: 1, duration: 1.1, delay: .2, ease: "power3.out" });
        gsap.to(".floating-bloom", { y: -13, rotate: 6, duration: 3, repeat: -1, yoyo: true, ease: "sine.inOut" });
      }, heroRef);
    });
    return () => ctx?.revert();
  }, []);

  const visibleProducts = useMemo(() => {
    const filtered = products.filter((p) => (category === "All pieces" || p.category === category) && `${p.name} ${p.category}`.toLowerCase().includes(query.toLowerCase()));
    if (sort === "Price: low to high") return filtered.sort((a, b) => a.price - b.price);
    if (sort === "Price: high to low") return filtered.sort((a, b) => b.price - a.price);
    return filtered;
  }, [category, products, query, sort]);

  const animateCart = (origin?: HTMLElement | null) => {
    const bag = document.querySelector(".bag-trigger") as HTMLElement | null;
    const image = (origin?.closest(".product-photo, .feature-card")?.querySelector("img") ?? origin?.closest(".product-modal")?.querySelector(".product-modal-photo img") ?? document.querySelector(".hero-image")) as HTMLImageElement | null;
    if (!bag || !image) return;
    const start = image.getBoundingClientRect();
    const end = bag.getBoundingClientRect();
    const clone = image.cloneNode(true) as HTMLImageElement;
    Object.assign(clone.style, { position: "fixed", zIndex: "100", left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px`, objectFit: "cover", pointerEvents: "none", transformOrigin: "center center", borderRadius: "2px", boxShadow: "0 18px 55px #20251b45" });
    document.body.appendChild(clone);
    import("gsap").then(({ gsap }) => gsap.to(clone, { x: end.left + end.width / 2 - (start.left + start.width / 2), y: end.top + end.height / 2 - (start.top + start.height / 2), width: 32, height: 38, opacity: .15, rotationY: 330, rotation: 18, borderRadius: "50%", duration: .78, ease: "power3.in", onComplete: () => clone.remove() }));
  };

  const addToCart = (product: Product, origin?: HTMLElement | null, size = "M") => {
    animateCart(origin);
    setCart((current) => {
      const found = current.find((line) => line.product.id === product.id && line.size === size);
      return found ? current.map((line) => line.product.id === product.id && line.size === size ? { ...line, qty: line.qty + 1 } : line) : [...current, { product, qty: 1, size }];
    });
    setNotice({ title: "Into your bag", body: `${product.name} was added to your bag.` });
    window.setTimeout(() => setNotice(null), 2400);
  };

  const changeQty = (id: string, delta: number, size: string) => setCart((current) => current.map((line) => line.product.id === id && line.size === size ? { ...line, qty: line.qty + delta } : line).filter((line) => line.qty > 0));

  const toggleSaved = (id: string) => setSaved((s) => s.includes(id) ? s.filter((item) => item !== id) : [...s, id]);

  const auth = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email || !password) return;
    if (supabase) {
      const result = authMode === "sign-up"
        ? await supabase.auth.signUp({ email, password, options: { data: { name: userName || email.split("@")[0] } } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) { setNotice({ title: "Could not sign you in", body: result.error.message }); window.setTimeout(() => setNotice(null), 3500); return; }
      setUserName(result.data.user?.user_metadata?.name ?? email.split("@")[0]);
      setNotice({ title: authMode === "sign-up" ? "Account created" : "Welcome back", body: result.data.session ? "You’re signed in to Kapur Chupur." : "Check your inbox to confirm your email." });
    } else {
      setUserName(userName || email.split("@")[0]);
      setNotice({ title: "Preview account", body: "Connect Supabase to enable secure customer accounts." });
    }
    setPanel(null);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const applyCoupon = async () => {
    const code = coupon.trim().toUpperCase();
    let percent = code === "NOBORSHO15" ? 15 : 0;
    if (supabase) {
      const { data } = await supabase.from("discount_codes").select("percent_off").eq("code", code).eq("active", true).maybeSingle();
      if (data) percent = data.percent_off;
    }
    if (!percent) { setNotice({ title: "Code not found", body: "Try NOBORSHO15 for a sample 15% discount." }); window.setTimeout(() => setNotice(null), 2800); return; }
    setDiscount(Math.round(subtotal * percent / 100));
    setNotice({ title: `${percent}% applied`, body: "Your discount is ready at checkout." });
    window.setTimeout(() => setNotice(null), 2400);
  };

  const checkout = async (event: React.FormEvent) => {
    event.preventDefault();
    const address = String(new FormData(event.currentTarget as HTMLFormElement).get("delivery_address") ?? "");
    const order = { id: `KC-${Date.now().toString().slice(-5)}`, person: userName || "Guest customer", product: cart.map((x) => x.product.name).join(", "), date: "Just now", amount: total, status: "Processing" };
    if (supabase) {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) { setNotice({ title: "Sign in to place an order", body: "Your bag is saved. Create an account or sign in to continue." }); window.setTimeout(() => setNotice(null), 3500); setPanel("account"); return; }
      const { data: savedOrder, error } = await supabase.rpc("checkout_cart", { p_items: Object.values(cart.reduce((items, line) => { const key = line.product.id; items[key] = { product_id: key, quantity: (items[key]?.quantity ?? 0) + line.qty }; return items; }, {} as Record<string, { product_id: string; quantity: number }>)), p_customer_name: userName || email, p_delivery_address: address, p_discount_code: coupon.trim() || null });
      if (error || !savedOrder) { setNotice({ title: "Order could not be placed", body: error?.message ?? "Please try again." }); window.setTimeout(() => setNotice(null), 3500); return; }
      order.id = String(savedOrder.id);
      order.amount = savedOrder.total;
    }
    setOrders((current) => [order, ...current]);
    setCart([]); setDiscount(0); setCoupon(""); setPanel(null); setCartOpen(false);
    setNotice({ title: "Order received", body: "Your demo order is in. Payment is simulated in this preview." });
    window.setTimeout(() => setNotice(null), 4000);
  };



  return (
    <main>
      <div className="announcement"><span className="announce-star">✳</span> Complimentary delivery on orders over ৳8,000 <span>·</span> A little gift in every parcel <span className="announce-arrow">↗</span></div>
      <header className={`site-header ${headerHidden && !mobileMenu ? "scroll-hidden" : ""}`} onFocusCapture={() => setHeaderHidden(false)}>
        <Link className="wordmark" href="/" aria-label="Kapur Chupur home">KAPUR CHUPUR<span className="wordmark-dot">®</span></Link>
        <nav className={`main-nav ${mobileMenu ? "mobile-open" : ""}`} aria-label="Main navigation">
          <Link href="/shop" onClick={() => setMobileMenu(false)}>New arrivals</Link>
          <Link href="/shop?category=Women" onClick={() => setMobileMenu(false)}>Women</Link>
          <Link href="/shop?category=Men" onClick={() => setMobileMenu(false)}>Men</Link>
          <Link href="/shop?category=Objects" onClick={() => setMobileMenu(false)}>Objects</Link>
          <Link href="/#noboborsho" onClick={() => setMobileMenu(false)}>Noboborsho edit</Link>
          <Link href="/erp" onClick={() => setMobileMenu(false)}>Mini ERP</Link>
        </nav>
        <div className="header-actions">
          <Link className="icon-button search-trigger" aria-label="Search the collection" href="/shop?focus=search"><Search size={18}/></Link>
          <button className="icon-button account-trigger" onClick={() => setPanel("account")} aria-label="Account"><UserRound size={18}/></button>
          <button className="icon-button bag-trigger" onClick={() => setCartOpen(true)} aria-label={`Shopping bag with ${totalCount} items`}><ShoppingBag size={19}/><span>Bag ({totalCount})</span></button>
          <button className="icon-button menu-trigger" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu"><Menu size={20}/></button>
        </div>
      </header>

      {view === "home" && <>
        <section className="hero" ref={heroRef}>
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-rule"/> THE SPRING / SUMMER COLLECTION · 2026</div>
            <h1>Wear your<br/><em>own story.</em></h1>
            <p>Considered clothing, made with the feeling of home and a little room for wonder.</p>
            <Link className="button button-dark" href="/shop">Explore the collection <ArrowRight size={16}/></Link>
            <div className="hero-note"><span className="hero-note-dot"/> MADE SLOWLY, WORN FOREVER</div>
          </div>
          <div className="hero-sculpture">
            <div className="hero-image-wrap"><div className="hero-image" role="img" aria-label="Model in an earthy, flowing look"/><div className="hero-image-grain"/></div>
            <div className="hero-index">01 <span/> 03</div>
            <div className="floating-bloom" aria-hidden="true"><span>✳</span><small>from Bengal<br/>with feeling</small></div>
            <div className="hero-stamp">K C<br/><span>STUDIO</span></div>
            <div className="hero-caption">The Bhor set<br/><span>Natural-dyed cotton · 03 / 06</span></div>
          </div>
          <div className="hero-side-note">DHAKA · EVERYWHERE</div>
        </section>

<div className="ticker"><div className="ticker-track">{Array.from({ length: 4 }, (_, i) => <span key={i}>MADE TO MOVE WITH YOU <b>✳</b> ROOTED IN BENGAL <b>✳</b> HERE FOR THE LONG RUN <b>✳</b></span>)}</div></div>

        <section className="manifesto" id="noboborsho">
          <div className="manifesto-kicker"><span>01 / THE ART OF ARRIVING</span><span>১৪৩৩ · NOBObORSHO EDITION</span></div>
          <div className="manifesto-content">
            <div className="manifesto-text"><div className="eyebrow"><span className="eyebrow-rule"/> ROOTED IN RITUAL, MADE FOR NOW</div><h2>A new year<br/>in full <em>colour.</em></h2><p>For the mornings that begin with alpana on the floor, old songs through open windows, and the promise of something beautiful still to come.</p><Link className="text-link" href="/shop?category=Women">Meet the Noboborsho edit <ArrowUpRight size={16}/></Link></div>
            <div className="festival-stage" aria-label="Illustrated Noboborsho festive display">
              <svg className="alpona-draw" viewBox="0 0 500 360" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2"><circle cx="250" cy="180" r="47"/><circle cx="250" cy="180" r="67"/><circle cx="250" cy="180" r="95"/><circle cx="250" cy="180" r="132"/><circle cx="250" cy="180" r="158"/><path d="M250 22 C270 58 270 78 250 103 C230 78 230 58 250 22ZM250 257 C270 282 270 302 250 338 C230 302 230 282 250 257ZM92 180 C128 160 148 160 173 180 C148 200 128 200 92 180ZM327 180 C352 160 372 160 408 180 C372 200 352 200 327 180Z"/><path d="M130 64 Q170 80 175 120 Q135 115 130 64ZM370 64 Q330 80 325 120 Q365 115 370 64ZM130 296 Q170 280 175 240 Q135 245 130 296ZM370 296 Q330 280 325 240 Q365 245 370 296Z"/><path d="M180 45 Q250 95 320 45 M180 315 Q250 265 320 315 M83 112 Q140 142 150 180 M417 112 Q360 142 350 180 M83 248 Q140 218 150 180 M417 248 Q360 218 350 180"/></g><g fill="currentColor"><circle cx="250" cy="180" r="7"/><circle cx="250" cy="22" r="4"/><circle cx="250" cy="338" r="4"/><circle cx="92" cy="180" r="4"/><circle cx="408" cy="180" r="4"/></g></svg><div className="festival-sun"/><div className="orbit orbit-one"/><div className="orbit orbit-two"/>
              <div className="festival-creature creature-one"><i>✦</i><span/><b>◡</b></div>
              <div className="festival-creature creature-two"><i>✿</i><span/><b>◡</b></div>
              <div className="festival-creature creature-three"><i>✳</i><span/><b>◡</b></div>
              <div className="festival-leaf leaf-a">❋</div><div className="festival-leaf leaf-b">✳</div>
              <div className="festival-callout">Bengali new year<br/><b>১৪৩৩</b></div>
              <div className="festival-lower">THE FIRST LIGHT · BOISHAKH</div>
            </div>
          </div>
          <div className="manifesto-foot"><span>COLLECTION NO. 04 — 2026</span><span>✳</span><span>A BRIGHTER BEGINNING, TOGETHER</span></div>
        </section>

        <section className="mini-erp-promo"><span className="eyebrow"><span className="eyebrow-rule"/> 01 · MINI ERP</span><h2>Beautiful on the outside.<br/><em>In control underneath.</em></h2><p>Orders, inventory, purchasing, customers and team access in one practical studio system.</p><Link className="button button-dark" href="/erp">Open the studio ERP <ArrowUpRight size={16}/></Link><div className="erp-orbit" aria-hidden="true">KC<br/><small>STUDIO OS</small></div></section>
      </>}

      {view === "shop" && <>
        <section className="shop-section shop-route" id="shop">
          <div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-rule"/> THE GOOD THINGS, RIGHT NOW</div><h2>New, and <em>worth keeping.</em></h2></div><Link className="text-link desktop-link" href="/shop">View all pieces <ArrowRight size={16}/></Link></div>
          <div className="shop-controls">
            <div className="category-tabs">{["All pieces", "Women", "Men", "Objects"].map((item) => <button key={item} onClick={() => setCategory(item)} className={category === item ? "selected" : ""}>{item}<span>{item === "All pieces" ? products.length : products.filter((p) => p.category === item).length}</span></button>)}</div>
            <div className="shop-tools"><label className="search-box"><Search size={15}/><input id="product-search" aria-label="Search products" placeholder="Find your piece" value={query} onChange={(e) => setQuery(e.target.value)}/>{query && <button onClick={() => setQuery("")} aria-label="Clear search"><X size={14}/></button>}</label><label className="sort-box"><SlidersHorizontal size={15}/><select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value)}><option>Featured</option><option>Price: low to high</option><option>Price: high to low</option></select><ChevronDown size={13}/></label></div>
          </div>
          <div className="product-grid">
            {visibleProducts.map((product, index) => <article className="product-card" key={product.id}>
              <div className="product-photo" style={{ backgroundColor: product.tone }} onClick={() => { setSelectedProduct(product); setPanel("product"); }} role="button" tabIndex={0} aria-label={`View ${product.name}`} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSelectedProduct(product); setPanel("product"); } }}>
                <img src={imageUrl(product.image)} alt={product.name} loading={index < 4 ? "eager" : "lazy"}/>
                {product.tag && <span className="product-tag">{product.tag}</span>}
                <button className={`favorite-button ${saved.includes(product.id) ? "favorited" : ""}`} onClick={(e) => { e.stopPropagation(); toggleSaved(product.id); }} aria-label={saved.includes(product.id) ? "Remove from saved pieces" : "Save piece"}><Heart size={16} fill={saved.includes(product.id) ? "currentColor" : "none"}/></button>
                <button className="quick-add" onClick={(e) => { e.stopPropagation(); addToCart(product,e.currentTarget); }}><Plus size={14}/> Add to bag</button>
              </div>
              <div className="product-meta"><div><h3>{product.name}</h3><span>{product.category} · Small batch</span></div><div className="product-prices"><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div></div>
              <div className="product-rating"><span>★★★★★</span><small>{product.rating.toFixed(1)} · 12 reviews</small></div>
            </article>)}
          </div>
          {visibleProducts.length === 0 && <div className="empty-search"><Sparkles size={20}/><p>No pieces found. Try another name or collection.</p><button className="text-link" onClick={() => { setQuery(""); setCategory("All pieces"); }}>Clear your search <ArrowRight size={15}/></button></div>}
          <div className="shop-bottom"><span>SHOWING {visibleProducts.length} OF {products.length} PIECES</span><Link className="text-link" href="/shop">Explore everything <ArrowRight size={15}/></Link></div>
        </section>
      </>}

      {view === "home" && <>
        <section className="craft-note"><div className="craft-image"><img src={imageUrl("photo-1515886657613-9f3515b0c78f", 1200)} alt="A quiet moment in a considered outfit" loading="lazy"/><span>EVERY THREAD HAS A PLACE TO BE</span></div><div className="craft-copy"><span className="eyebrow"><span className="eyebrow-rule"/> THOUGHTFULLY, FROM THE FIRST THREAD</span><h2>Good clothes.<br/><em>Better feelings.</em></h2><p>We work in small runs, with natural fibres, considered details and people whose hands know their craft. The result is clothing with a little more life in it.</p><div className="craft-points"><div><span>01</span><b>Made in small runs</b></div><div><span>02</span><b>Natural, lasting fibres</b></div><div><span>03</span><b>Crafted close to home</b></div></div><button className="text-link" onClick={() => { setInfo({ title: "Our way of making", body: "We make in considered small runs, choose natural fibres, and work with craftspeople close to home. Each piece is designed to be worn often, cared for, and kept." }); setPanel("info"); }}>A note on how we make <ArrowUpRight size={15}/></button></div></section>

        <section className="service-strip"><div><span className="service-icon"><Truck size={20}/></span><div><b>A little further, free</b><small>Complimentary delivery over ৳8,000</small></div></div><div><span className="service-icon"><Sparkles size={19}/></span><div><b>Ready for gifting</b><small>Thoughtful wrapping, on us</small></div></div><div><span className="service-icon"><ShieldCheck size={20}/></span><div><b>Made to last</b><small>Carefully chosen natural fibres</small></div></div></section>

        <section className="newsletter"><div className="newsletter-art">✳</div><div className="eyebrow"><span className="eyebrow-rule"/> A LETTER, NOW AND THEN</div><h2>Good things find<br/><em>their way to you.</em></h2><p>New arrivals, stories from the studio and the occasional little surprise. No noise, promise.</p><form onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget; const field = form.elements.namedItem("newsletter-email") as HTMLInputElement; if (!supabase) { setNotice({ title: "Newsletter unavailable", body: "Please try again later. The studio list is not connected right now." }); window.setTimeout(() => setNotice(null), 3500); return; } const address = field.value.trim().toLowerCase(); const { error } = await supabase.from("newsletter_subscribers").insert({ email: address }); if (error && error.code !== "23505") { setNotice({ title: "Could not subscribe", body: error.message }); window.setTimeout(() => setNotice(null), 3500); return; } setNotice({ title: error ? "Already on the list" : "You’re on the list", body: error ? "This email already receives studio notes." : "Thank you. The next letter will find its way to you." }); form.reset(); window.setTimeout(() => setNotice(null), 3500); }}><label className="sr-only" htmlFor="newsletter-email">Email address</label><input id="newsletter-email" name="newsletter-email" required type="email" placeholder="Your email address"/><button type="submit" aria-label="Subscribe to the newsletter"><ArrowRight size={17}/></button></form><small>By subscribing, you agree to receive a few thoughtful notes from us.</small></section>
      </>}

      <footer className="site-footer"><div className="footer-top"><div className="footer-brand"><Link className="wordmark footer-wordmark" href="/">KAPUR CHUPUR<span className="wordmark-dot">®</span></Link><p>Wear your own story.<br/>Dhaka · Everywhere</p><a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noreferrer"><Instagram size={18}/></a></div><div className="footer-column"><span>THE COLLECTION</span><Link href="/shop?category=Women">Women</Link><Link href="/shop?category=Men">Men</Link><Link href="/shop?category=Objects">Objects</Link></div><div className="footer-column"><span>HERE TO HELP</span><button onClick={() => { setInfo({ title: "Delivery & returns", body: "Delivery is complimentary on orders over ৳8,000. For a return, exchange, or delivery question, open a customer support conversation and our studio team will help you." }); setPanel("info"); }}>Delivery & returns</button><button onClick={() => { setInfo({ title: "A good fit", body: "Pieces are designed for an easy, comfortable fit. Each product page includes the available sizes; if you are between sizes or need measurements, open a support conversation and our team will help you choose." }); setPanel("info"); }}>Size notes</button><Link href="/support">Customer support · chat</Link><button onClick={() => setPanel("account")}>Your account</button></div><div className="footer-column footer-note"><span>A SMALL NOTE</span><p>Made for a life well lived, and worn a little differently each time.</p><span className="footer-bangla">নিজের মতো করে পরুন।</span></div></div><div className="footer-bottom"><span>© KAPUR CHUPUR STUDIO 2026</span><span>MADE WITH FEELING IN BANGLADESH <b>✳</b></span><Link className="admin-entry" href="/erp">01 · MINI ERP ↗</Link></div></footer>

      {cartOpen && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setCartOpen(false)}><aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title"><div className="drawer-head"><div><span className="eyebrow"><span className="eyebrow-rule"/> A FEW GOOD THINGS</span><h2 id="bag-title">Your bag <em>({totalCount})</em></h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close bag"><X size={20}/></button></div>{cart.length ? <><div className="cart-lines">{cart.map(({ product, qty, size }) => <div className="cart-line" key={`${product.id}-${size}`}><img src={imageUrl(product.image, 300)} alt=""/><div className="cart-line-info"><b>{product.name}</b><span>{product.category} · Size {size} · Small batch</span><div className="quantity-control"><button onClick={() => changeQty(product.id, -1, size)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{qty}</span><button onClick={() => changeQty(product.id, 1, size)} aria-label="Increase quantity"><Plus size={13}/></button></div></div><strong>{money(product.price * qty)}</strong><button className="remove-line" onClick={() => setCart((c) => c.filter((x) => x.product.id !== product.id || x.size !== size))} aria-label={`Remove ${product.name}`}><X size={15}/></button></div>)}</div><div className="cart-perk"><Truck size={17}/><span>{subtotal >= 8000 ? "Your delivery is on us." : `Add ${money(8000 - subtotal)} for complimentary delivery.`}</span></div><div className="coupon-box"><label htmlFor="coupon">A little code?</label><div><input id="coupon" placeholder="NOBORSHO15" value={coupon} onChange={(e) => setCoupon(e.target.value)}/><button onClick={applyCoupon}>Apply</button></div></div><div className="cart-summary"><div><span>Subtotal</span><b>{money(subtotal)}</b></div>{discount > 0 && <div><span>Studio discount</span><b>−{money(discount)}</b></div>}<div className="cart-total"><span>Total</span><b>{money(total)}</b></div><button className="button button-dark checkout-button" onClick={() => { setCartOpen(false); setPanel("checkout"); }}>Continue to checkout <ArrowRight size={16}/></button><small>Payment is in sandbox preview mode.</small></div></> : <div className="cart-empty"><div className="empty-bag"><ShoppingBag size={29}/></div><h3>A little room in here.</h3><p>Your next favourite may be just around the corner.</p><button className="button button-dark" onClick={() => { setCartOpen(false); window.location.href = "/shop"; }}>Find your piece <ArrowRight size={15}/></button></div>}</aside></div>}

      {panel && <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setPanel(null)}>
        {panel === "account" && <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="account-title"><button className="modal-close" onClick={() => setPanel(null)} aria-label="Close"><X size={20}/></button><div className="modal-eyebrow"><span className="eyebrow-rule"/> YOUR LITTLE CORNER</div><h2 id="account-title">{userName ? `Hello, ${userName}.` : "Come on in."}</h2><p className="modal-intro">Keep your orders close and your saved pieces somewhere safe.</p>{userName ? <div className="account-signed"><div className="account-avatar">{userName.slice(0,1).toUpperCase()}</div><b>{email}</b><span>{supabase ? "Your account is connected." : "Preview account · your details stay here."}</span>{supabase && <div className="account-orders"><div className="account-orders-title">YOUR RECENT ORDERS <span>{orders.length}</span></div>{orders.length ? orders.slice(0,3).map((order)=><div className="account-order" key={order.id}><span><b>{order.product}</b><small>{order.id}</small></span><span className={`order-status status-${order.status.toLowerCase()}`}>{order.status}</span></div>):<p>Your first order will appear here.</p>}</div>}<button className="button button-outline" onClick={async () => { await supabase?.auth.signOut(); setUserName(""); setEmail(""); setOrders(orderSeed); setPanel(null); }}>Sign out <ArrowRight size={15}/></button></div> : <><div className="auth-switch"><button className={authMode === "sign-up" ? "active" : ""} onClick={() => setAuthMode("sign-up")}>Create account</button><button className={authMode === "sign-in" ? "active" : ""} onClick={() => setAuthMode("sign-in")}>Sign in</button></div><form className="modal-form" onSubmit={auth}>{authMode === "sign-up" && <label>Your name<input value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="How should we call you?"/></label>}<label>Email address<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters"/></label><button type="submit" className="button button-dark">{authMode === "sign-up" ? "Create your account" : "Welcome back"} <ArrowRight size={15}/></button></form><small className="modal-footnote">{supabase ? "Your account is secured by Supabase Auth." : "Account sign-in is a preview until Supabase is connected."}</small></>}</section>}
        {panel === "checkout" && <section className="modal-card checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title"><button className="modal-close" onClick={() => setPanel(null)} aria-label="Close"><X size={20}/></button><div className="modal-eyebrow"><span className="eyebrow-rule"/> ALMOST YOURS</div><h2 id="checkout-title">Make it <em>official.</em></h2><p className="modal-intro">A few details for your delivery. Payment is simulated in this sandbox.</p><form className="modal-form" onSubmit={checkout}><label>Full name<input required defaultValue={userName} placeholder="Your name" onChange={(e) => setUserName(e.target.value)}/></label><label>Email address<input required type="email" defaultValue={email} placeholder="you@example.com" onChange={(e) => setEmail(e.target.value)}/></label><label>Delivery address<textarea name="delivery_address" required placeholder="House, road, area, city" rows={3}/></label><div className="checkout-total"><span>{totalCount} pieces · {discount ? "discount applied" : "delivery calculated at dispatch"}</span><b>{money(total)}</b></div><button className="button button-dark" type="submit">Place demo order <ArrowRight size={15}/></button></form><div className="secure-note"><ShieldCheck size={15}/> Secure checkout preview · No charge will be made</div></section>}
        {panel === "product" && selectedProduct && <section className="modal-card product-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><button className="modal-close" onClick={() => setPanel(null)} aria-label="Close"><X size={20}/></button><div className="product-modal-photo"><img src={imageUrl(selectedProduct.image, 800)} alt={selectedProduct.name}/></div><div className="product-modal-copy"><span className="eyebrow"><span className="eyebrow-rule"/> {selectedProduct.category.toUpperCase()} · SMALL BATCH</span><h2 id="detail-title">{selectedProduct.name}</h2><div className="modal-price">{money(selectedProduct.price)} {selectedProduct.oldPrice && <del>{money(selectedProduct.oldPrice)}</del>}</div><div className="rating-line"><span>★★★★★</span> {selectedProduct.rating.toFixed(1)} · 12 studio notes</div><p>Easy to wear, lovely to live in. Thoughtfully made in a soft, breathable natural fabric, with small details that feel like you.</p><div className="size-selector"><span>Choose a size <small>· {selectedSize} selected · true to size</small></span><div>{["XS", "S", "M", "L", "XL"].map((size) => <button key={size} onClick={() => setSelectedSize(size)} className={size === selectedSize ? "size-selected" : ""} aria-pressed={size === selectedSize}>{size}</button>)}</div></div><div className="stock-note"><span/> {selectedProduct.stock > 10 ? "In studio · ready to go" : `Only ${selectedProduct.stock} left in this run`}</div><button className="button button-dark detail-add" onClick={(e) => { addToCart(selectedProduct,e.currentTarget,selectedSize); setPanel(null); }}>Add {selectedSize} to bag · {money(selectedProduct.price)} <ShoppingBag size={16}/></button><div className="detail-perk"><Truck size={16}/> Complimentary delivery over ৳8,000</div></div></section>}
        {panel === "product" && selectedProduct && <section className="modal-card product-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title"><button className="modal-close" onClick={() => setPanel(null)} aria-label="Close"><X size={20}/></button><div className="product-modal-photo"><img src={imageUrl(selectedProduct.image, 800)} alt={selectedProduct.name}/></div><div className="product-modal-copy"><span className="eyebrow"><span className="eyebrow-rule"/> {selectedProduct.category.toUpperCase()} · SMALL BATCH</span><h2 id="detail-title">{selectedProduct.name}</h2><div className="modal-price">{money(selectedProduct.price)} {selectedProduct.oldPrice && <del>{money(selectedProduct.oldPrice)}</del>}</div><div className="rating-line"><span>★★★★★</span> {selectedProduct.rating.toFixed(1)} · 12 studio notes</div><p>Easy to wear, lovely to live in. Thoughtfully made in a soft, breathable natural fabric, with small details that feel like you.</p><div className="size-selector"><span>Choose a size <small>· {selectedSize} selected · true to size</small></span><div>{["XS", "S", "M", "L", "XL"].map((size) => <button key={size} onClick={() => setSelectedSize(size)} className={size === selectedSize ? "size-selected" : ""} aria-pressed={size === selectedSize}>{size}</button>)}</div></div><div className="stock-note"><span/> {selectedProduct.stock > 10 ? "In studio · ready to go" : `Only ${selectedProduct.stock} left in this run`}</div><button className="button button-dark detail-add" onClick={(e) => { addToCart(selectedProduct,e.currentTarget,selectedSize); setPanel(null); }}>Add {selectedSize} to bag · {money(selectedProduct.price)} <ShoppingBag size={16}/></button><div className="detail-perk"><Truck size={16}/> Complimentary delivery over ৳8,000</div></div></section>}
        {panel === "info" && <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="info-title"><button className="modal-close" onClick={() => setPanel(null)} aria-label="Close"><X size={20}/></button><div className="modal-eyebrow"><span className="eyebrow-rule"/> KAPUR CHUPUR · THE DETAILS</div><h2 id="info-title">{info.title}</h2><p className="modal-intro">{info.body}</p><Link className="button button-dark" href="/support" onClick={() => setPanel(null)}>Talk to the studio <ArrowUpRight size={15}/></Link></section>}
      </div>}

      {notice && <div className="toast" role="status"><span className="toast-check"><Check size={15}/></span><div><b>{notice.title}</b><small>{notice.body}</small></div><button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16}/></button></div>}
    </main>
  );
}

