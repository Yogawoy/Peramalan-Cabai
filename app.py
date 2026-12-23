import warnings
from datetime import date
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

st.set_page_config(
    page_title="SiPeramalan Cabai — Random Forest",
    page_icon=":material/monitoring:",
    layout="wide",
    initial_sidebar_state="auto",
)

MODEL_PATH = Path(__file__).parent / "model_rf_cabai.joblib"

NAMA_BULAN = {
    1: "Januari",
    2: "Februari",
    3: "Maret",
    4: "April",
    5: "Mei",
    6: "Juni",
    7: "Juli",
    8: "Agustus",
    9: "September",
    10: "Oktober",
    11: "November",
    12: "Desember",
}

FEATURE_LABELS = {
    "Rainfall_t1": "Curah Hujan (t-1)",
    "Cayenne_t1": "Harga Cabai Rawit (t-1)",
    "RedChili_t1": "Harga Cabai Merah (t-1)",
    "RainyDays_t1": "Jumlah Hari Hujan (t-1)",
    "Inflation_t1": "Inflasi (t-1)",
    "Bulan_t": "Bulan Target (t)",
}

COMMODITY_LABELS = {
    "Red Chili Price (Rp)": "Cabai Merah",
    "Cayenne Price (Rp)": "Cabai Rawit",
}

COMMODITY_COLORS = {
    "Cabai Merah": "#BF303B",
    "Cabai Rawit": "#6B7E77",
}

NAV_ITEMS = [
    ("dashboard", "Dashboard"),
    ("predict", "Simulasi Prediksi"),
    ("eval", "Evaluasi Model"),
    ("history", "Data Historis"),
]


def inject_styles() -> None:
    """Memuat gaya antarmuka Streamlit dari satu stylesheet."""
    css_path = Path(__file__).parent / "styles" / "streamlit.css"
    st.markdown(f"<style>{css_path.read_text(encoding='utf-8')}</style>", unsafe_allow_html=True)



def render_navbar(metrics: dict, best_params: dict) -> str:
    """Merender navigasi sidebar bergaya menu web (tanpa radio opsi)."""
    if "active_page" not in st.session_state:
        st.session_state["active_page"] = "dashboard"

    with st.sidebar:
        st.markdown(
            """
            <div class="nav-brand">
                <span class="nav-logo" aria-hidden="true"><svg viewBox="0 0 40 44" fill="none"><path d="M27 12c-2-5 0-8 5-9" stroke="#48705c" stroke-width="3" stroke-linecap="round"/><path d="M27 12C15 9 13 20 14 26c1 7-5 10-10 12 12 3 27-5 29-16 1-5-1-8-6-10Z" fill="#bf303b"/><path d="M25 17c-5 1-6 5-6 9" stroke="white" stroke-width="2" stroke-linecap="round"/></svg></span>
                <div>
                    <div class="nav-title">SiPeramalan<span>Cabai</span></div>
                    <div class="nav-sub">Analisis & peramalan harga</div>
                </div>
            </div>
            <div class="nav-section-label">Menu utama</div>
            """,
            unsafe_allow_html=True,
        )

        for page_id, label in NAV_ITEMS:
            is_active = st.session_state["active_page"] == page_id
            if st.button(
                label,
                key=f"nav_{page_id}",
                type="primary" if is_active else "secondary",
                width="stretch",
                icon={"dashboard": ":material/dashboard:", "predict": ":material/query_stats:", "eval": ":material/analytics:", "history": ":material/table_chart:"}[page_id],
            ):
                st.session_state["active_page"] = page_id
                st.rerun()

        with st.container(key="sidebar_model"):
            st.markdown(
                f'<div class="sidebar-badge-title">Model peramalan</div>'
                f'<div class="sidebar-model-name">Random Forest</div>'
                f'<div class="sidebar-model-meta">{best_params.get("n_estimators", "-")} pohon · 6 fitur prediksi</div>'
                f'<div class="sidebar-model-score"><span>MAPE uji 2023</span><strong>{format_pct(metrics["MAPE"])}</strong></div>',
                unsafe_allow_html=True,
            )
            with st.expander("Tentang model"):
                st.caption(f"Kedalaman maksimum: {best_params.get('max_depth', '-')}. "
                           "Model menggunakan harga cabai, cuaca, inflasi, dan bulan target.")
        st.markdown(
            '<div class="sidebar-footnote"><span>Dataset penelitian</span>'
            '<strong>2016 — 2023</strong><span>96 observasi bulanan</span></div>',
            unsafe_allow_html=True,
        )

    return st.session_state["active_page"]


def render_header(kicker: str, title: str, subtitle: str) -> None:
    st.markdown(
        f"""
        <div class="page-header">
            <div class="page-kicker">SiPeramalan Cabai / {kicker}</div>
            <h1 class="page-title">{title}</h1>
            <p class="page-subtitle">{subtitle}</p>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_kpi_row(cards: list[dict[str, str]]) -> None:
    """Merender baris kartu KPI berjajar rapi tanpa truncation."""
    parts = ['<div class="kpi-grid">']
    for card in cards:
        hint = card.get("hint", "")
        tone = card.get("tone", "")
        hint_cls = "kpi-hint"
        if tone == "neg":
            hint_cls += " kpi-hint-neg"
        elif tone == "pos":
            hint_cls += " kpi-hint-pos"
        hint_html = f'<div class="{hint_cls}">{hint}</div>' if hint else ""
        parts.append(
            f'<div class="kpi-card">'
            f'<div class="kpi-label">{card["label"]}</div>'
            f'<div class="kpi-value">{card["value"]}</div>'
            f"{hint_html}"
            f"</div>"
        )
    parts.append("</div>")
    st.markdown("".join(parts), unsafe_allow_html=True)


def style_plotly_chart(fig: go.Figure, is_currency: bool = True, height: int = 380) -> go.Figure:
    """Menyeragamkan tema, margin, dan format angka grafik Plotly agar mudah dibaca."""
    fig.update_layout(
        template="plotly_white",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="#FFFFFF",
        hoverlabel=dict(bgcolor="#20352e", font_color="white"),
        separators=",.",
        font=dict(family="Plus Jakarta Sans, sans-serif", color="#465550", size=12),
        height=height,
        margin=dict(l=12, r=12, t=40, b=12),
        hovermode="x unified",
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="left", x=0, title_text=""),
    )
    fig.update_xaxes(showgrid=False, showline=False, nticks=6, title_text=None)
    yaxis_cfg = dict(gridcolor="#eef1ef", zeroline=False, nticks=5, title_text=None)
    if is_currency:
        yaxis_cfg.update(tickprefix="Rp ", tickformat="~s", separatethousands=True)
    fig.update_yaxes(**yaxis_cfg)
    return fig


@st.cache_resource
def load_bundle(path: Path, mtime: float) -> dict:
    """Memuat model Random Forest; melatih ulang otomatis dari Dataset Cabe.xlsx jika versi sklearn cloud berbeda."""
    _ = mtime
    if path.exists():
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                return joblib.load(path)
        except Exception:
            pass
    from train_model import main as retrain_model

    retrain_model()
    return joblib.load(path)


def format_rp(nilai: float) -> str:
    if nilai < 0:
        return f"-Rp {abs(nilai):,.0f}".replace(",", ".")
    return f"Rp {nilai:,.0f}".replace(",", ".")


def format_pct(nilai: float) -> str:
    return f"{nilai:.2f}%".replace(".", ",")


def build_feature_df(
    rainfall: float,
    cayenne: float,
    red_chili: float,
    rainy_days: int,
    inflation: float,
    bulan_target: int,
    feature_cols: list[str],
) -> pd.DataFrame:
    row = {
        "Rainfall_t1": float(rainfall),
        "Cayenne_t1": float(cayenne),
        "RedChili_t1": float(red_chili),
        "RainyDays_t1": float(rainy_days),
        "Inflation_t1": float(inflation),
        "Bulan_t": int(bulan_target),
    }
    return pd.DataFrame([row])[feature_cols]


# --- Inisialisasi Aplikasi ---
inject_styles()

model_mtime = MODEL_PATH.stat().st_mtime if MODEL_PATH.exists() else 0.0
bundle = load_bundle(MODEL_PATH, model_mtime)
final_model = bundle["model"]
eval_model = bundle["eval_model"]
feature_cols = bundle["feature_cols"]
best_params = bundle["best_params"]
metrics = bundle["metrics_2023"]
test_results = bundle["test_results_2023"].copy()
default_input = bundle["default_input_des_2023"]
df_raw = bundle["dataset_raw"].copy()
df_raw["Month"] = pd.to_datetime(df_raw["Month"])
df_raw = df_raw.sort_values("Month").reset_index(drop=True)

active_page = render_navbar(metrics, best_params)

# --- Halaman 1: Dashboard & Tren Historis ---
if active_page == "dashboard":
    render_header(
        "Ringkasan & Analisis Historis",
        "Dashboard Harga Cabai Merah",
        "Gambaran pergerakan harga komoditas bulanan (2016–2023), faktor cuaca dan inflasi, serta tingkat akurasi model Random Forest.",
    )
    if st.button("Buat simulasi harga", icon=":material/query_stats:", type="primary"):
        st.session_state["active_page"] = "predict"
        st.rerun()

    avg_red = float(df_raw["Red Chili Price (Rp)"].mean())
    max_idx = int(df_raw["Red Chili Price (Rp)"].idxmax())
    min_idx = int(df_raw["Red Chili Price (Rp)"].idxmin())
    last_row = df_raw.iloc[-1]
    diff_last = float(last_row["Red Chili Price (Rp)"]) - avg_red

    render_kpi_row(
        [
            {
                "label": "Harga Terakhir (Des 2023)",
                "value": format_rp(last_row["Red Chili Price (Rp)"]),
                "hint": f"{format_rp(diff_last)} vs rata-rata historis",
                "tone": "neg" if diff_last < 0 else "pos",
            },
            {
                "label": "Rata-rata 2016–2023",
                "value": format_rp(avg_red),
                "hint": f"{len(df_raw)} bulan observasi",
            },
            {
                "label": "Puncak Tertinggi",
                "value": format_rp(df_raw.loc[max_idx, "Red Chili Price (Rp)"]),
                "hint": f"Terjadi pada {df_raw.loc[max_idx, 'Month'].strftime('%b %Y')}",
            },
            {
                "label": "Akurasi Uji 2023 (MAPE)",
                "value": format_pct(metrics["MAPE"]),
                "hint": f"MAE {format_rp(metrics['MAE'])} · Sangat Akurat",
                "tone": "pos",
            },
        ]
    )

    st.markdown(
        f"""
        <div class="insight-box">
            <strong>Posisi harga terakhir.</strong> Harga cabai merah Desember 2023 berada
            <strong>{format_pct(abs(diff_last) / avg_red * 100)} {'di bawah' if diff_last < 0 else 'di atas'}</strong>
            rata-rata historis. Seluruh angka menggunakan dataset penelitian 2016–2023.
        </div>
        """,
        unsafe_allow_html=True,
    )

    st.subheader("Pergerakan harga cabai")
    ctrl1, ctrl2 = st.columns([3, 1])
    with ctrl1:
        pilihan_raw = st.multiselect(
            "Komoditas yang ditampilkan:",
            list(COMMODITY_LABELS.keys()),
            default=["Red Chili Price (Rp)", "Cayenne Price (Rp)"],
            format_func=lambda c: COMMODITY_LABELS[c],
        )
    with ctrl2:
        tampilkan_rata = st.checkbox("Garis rata-rata Cabai Merah", value=True)

    if pilihan_raw:
        df_plot = df_raw[["Month"] + pilihan_raw].rename(columns=COMMODITY_LABELS)
        selected_labels = [COMMODITY_LABELS[c] for c in pilihan_raw]

        fig_harga = px.line(
            df_plot,
            x="Month",
            y=selected_labels,
            color_discrete_map=COMMODITY_COLORS,
            labels={"Month": "Bulan", "value": "Harga (Rp/kg)", "variable": ""},
        )
        fig_harga.update_traces(line=dict(width=2.3))
        if tampilkan_rata and "Cabai Merah" in selected_labels:
            fig_harga.add_hline(
                y=avg_red,
                line_dash="dot",
                line_color="#78716C",
                annotation_text=f"Rata-rata Cabai Merah ({format_rp(avg_red)})",
                annotation_position="top left",
            )
        style_plotly_chart(fig_harga, is_currency=True, height=330)
        st.plotly_chart(fig_harga, width="stretch")
    else:
        st.info("Pilih minimal satu komoditas untuk menampilkan grafik tren.")

    c_left, c_right = st.columns(2)
    with c_left:
        st.subheader("Curah Hujan Bulanan")
        fig_rain = px.bar(
            df_raw,
            x="Month",
            y="Rainfall (mm)",
            color_discrete_sequence=["#6B7E77"],
            labels={"Month": "Bulan", "Rainfall (mm)": "Curah Hujan (mm)"},
        )
        style_plotly_chart(fig_rain, is_currency=False, height=300)
        fig_rain.update_yaxes(title_text="mm")
        st.plotly_chart(fig_rain, width="stretch")

    with c_right:
        st.subheader("Inflasi Bulanan")
        fig_inf = px.area(
            df_raw,
            x="Month",
            y="Inflation",
            color_discrete_sequence=["#6B7E77"],
            labels={"Month": "Bulan", "Inflation": "Inflasi (%)"},
        )
        style_plotly_chart(fig_inf, is_currency=False, height=300)
        fig_inf.update_yaxes(title_text="%")
        st.plotly_chart(fig_inf, width="stretch")


# --- Halaman 2: Prediksi Harga (Simulasi) ---
elif active_page == "predict":
    render_header(
        "Simulasi Peramalan",
        "Simulasi harga cabai merah",
        f"Masukkan kondisi komoditas dan cuaca bulan berjalan (t-1) serta bulan target (t) untuk menghasilkan estimasi harga dari {best_params['n_estimators']} pohon Random Forest.",
    )

    def _reset_preset_date() -> None:
        st.session_state["preset_date"] = date(2023, 12, 1)

    if "preset_date" not in st.session_state:
        st.session_state["preset_date"] = date(2023, 12, 1)

    d_col, r_col = st.columns([3, 1], vertical_alignment="bottom")
    with d_col:
        picked_date = st.date_input(
            "Pilih bulan acuan dari kalender (data historis 2016–2023):",
            min_value=date(2016, 1, 1),
            max_value=date(2023, 12, 31),
            format="DD/MM/YYYY",
            key="preset_date",
            help="Klik kolom tanggal untuk membuka pop-up kalender. Sistem otomatis mengambil bulan & tahun dari tanggal yang dipilih.",
        )
    with r_col:
        st.button("Reset ke Des 2023", on_click=_reset_preset_date, width="stretch")

    picked_ym = f"{picked_date.year:04d}-{picked_date.month:02d}"
    matched = df_raw[df_raw["Month"].dt.strftime("%Y-%m") == picked_ym]
    row_sel = matched.iloc[0] if not matched.empty else df_raw.iloc[-1]
    next_month = (row_sel["Month"].month % 12) + 1
    next_year = row_sel["Month"].year + (1 if row_sel["Month"].month == 12 else 0)

    st.caption(f"Data acuan: {NAMA_BULAN[row_sel['Month'].month]} {row_sel['Month'].year}. "
               "Nilai historis mengisi form secara otomatis; sesuaikan untuk membuat skenario.")

    init_vals = {
        "rainfall": float(row_sel["Rainfall (mm)"]),
        "cayenne": float(row_sel["Cayenne Price (Rp)"]),
        "red_chili": float(row_sel["Red Chili Price (Rp)"]),
        "rainy_days": int(row_sel["Number of Rainy Days"]),
        "inflation": float(row_sel["Inflation"]),
        "bulan_t": int(next_month),
        "context_end": row_sel["Month"],
    }

    with st.form("form_prediksi"):
        st.markdown('<div class="section-caption">Harga cabai bulan acuan</div>', unsafe_allow_html=True)
        p1, p2 = st.columns(2)
        with p1:
            red_chili_t1 = st.number_input(
                "Cabai Merah (Rp/kg)",
                min_value=0.0,
                value=init_vals["red_chili"],
                step=500.0,
                format="%.0f",
            )
        with p2:
            cayenne_t1 = st.number_input(
                "Cabai Rawit (Rp/kg)",
                min_value=0.0,
                value=init_vals["cayenne"],
                step=500.0,
                format="%.0f",
            )

        st.markdown('<div class="section-caption">Cuaca, inflasi, dan bulan target</div>', unsafe_allow_html=True)
        w1, w2 = st.columns(2)
        with w1:
            rainfall_t1 = st.number_input(
                "Curah Hujan (mm)",
                min_value=0.0,
                value=init_vals["rainfall"],
                step=5.0,
            )
        with w2:
            rainy_days_t1 = st.number_input(
                "Hari Hujan (hari)",
                min_value=0,
                max_value=31,
                value=init_vals["rainy_days"],
                step=1,
            )
        w3, w4 = st.columns(2)
        with w3:
            inflation_t1 = st.number_input(
                "Inflasi (%)",
                value=init_vals["inflation"],
                step=0.05,
                format="%.2f",
            )
        with w4:
            bulan_t = st.selectbox(
                "Bulan Target Prediksi (t)",
                options=list(NAMA_BULAN.keys()),
                index=init_vals["bulan_t"] - 1,
                format_func=lambda m: f"{m} — {NAMA_BULAN[m]}",
            )

        st.form_submit_button("Hitung prediksi harga", type="primary", icon=":material/query_stats:", width="stretch")

    input_df = build_feature_df(
        rainfall_t1,
        cayenne_t1,
        red_chili_t1,
        rainy_days_t1,
        inflation_t1,
        bulan_t,
        feature_cols,
    )

    prediksi = float(final_model.predict(input_df)[0])
    target_year = row_sel["Month"].year + (1 if bulan_t <= row_sel["Month"].month else 0)
    tree_preds = np.array([tree.predict(input_df.values)[0] for tree in final_model.estimators_])
    selisih = prediksi - red_chili_t1
    persen = (selisih / red_chili_t1 * 100) if red_chili_t1 > 0 else 0.0

    if persen > 3:
        pill_cls, arah_teks = "pill-up", f"▲ Naik {format_rp(abs(selisih))} (+{format_pct(persen)}) vs bulan t-1"
        saran_teks = "Harga diprediksi naik cukup signifikan. Sebaiknya amankan stok dan pantau pasokan lebih awal."
    elif persen < -3:
        pill_cls, arah_teks = "pill-down", f"▼ Turun {format_rp(abs(selisih))} (-{format_pct(abs(persen))}) vs bulan t-1"
        saran_teks = "Harga diprediksi melandai dibanding bulan ini; tekanan pasokan cenderung lebih ringan."
    else:
        pill_cls, arah_teks = "pill-flat", f"● Relatif Stabil ({format_rp(selisih)} / {persen:+.2f}%) vs bulan t-1"
        saran_teks = "Pergerakan harga diprediksi berada pada kisaran stabil dibanding bulan sebelumnya."

    st.divider()
    res_left, res_right = st.columns([2, 3])
    with res_left:
        st.markdown(
            f"""
            <div class="pred-card">
                <div class="pred-label">Estimasi cabai merah · {NAMA_BULAN[bulan_t]} {target_year}</div>
                <div class="pred-value">{format_rp(prediksi)} <span class="pred-unit">/ kg</span></div>
                <span class="pred-pill {pill_cls}">{arah_teks}</span>
            </div>
            """,
            unsafe_allow_html=True,
        )
        render_kpi_row(
            [
                {
                    "label": "Rentang output antar pohon",
                    "value": f"{format_rp(tree_preds.min())} – {format_rp(tree_preds.max())}",
                },
                {
                    "label": "Simpangan Antar Pohon",
                    "value": format_rp(tree_preds.std()),
                },
            ]
        )
        st.markdown(f'<div class="insight-box"><strong>Rekomendasi:</strong> {saran_teks}</div>', unsafe_allow_html=True)

    with res_right:
        df_ctx = df_raw[df_raw["Month"] <= init_vals["context_end"]].tail(12).copy()
        next_date = pd.Timestamp(year=int(target_year), month=bulan_t, day=1)

        fig_ctx = go.Figure()
        fig_ctx.add_trace(
            go.Scatter(
                x=df_ctx["Month"],
                y=df_ctx["Red Chili Price (Rp)"],
                mode="lines+markers",
                name="Aktual (12 Bulan Terakhir)",
                line=dict(color="#475569", width=2.5),
                marker=dict(size=6),
            )
        )
        fig_ctx.add_trace(
            go.Scatter(
                x=[df_ctx["Month"].iloc[-1], next_date],
                y=[df_ctx["Red Chili Price (Rp)"].iloc[-1], prediksi],
                mode="lines+markers",
                name=f"Prediksi ({NAMA_BULAN[bulan_t]})",
                line=dict(color="#BF303B", width=3, dash="dot"),
                marker=dict(size=11, color="#BF303B", symbol="diamond"),
            )
        )
        st.subheader("Posisi Prediksi terhadap Tren 12 Bulan Terakhir")
        style_plotly_chart(fig_ctx, is_currency=True, height=330)
        st.plotly_chart(fig_ctx, width="stretch")

    with st.expander("Lihat distribusi prediksi antar pohon"):
        fig_hist = px.histogram(
            x=tree_preds,
            nbins=20,
            color_discrete_sequence=["#78716C"],
            labels={"x": "Prediksi per Pohon (Rp)", "y": "Jumlah Pohon"},
        )
        fig_hist.add_vline(
            x=prediksi,
            line_dash="dash",
            line_color="#BF303B",
            annotation_text=f"Rata-rata RF: {format_rp(prediksi)}",
        )
        style_plotly_chart(fig_hist, is_currency=False, height=280)
        fig_hist.update_xaxes(tickprefix="Rp ", separatethousands=True)
        fig_hist.update_yaxes(title_text="Jumlah Pohon")
        st.plotly_chart(fig_hist, width="stretch")

    with st.expander("Prediksi Banyak Sekaligus (Upload CSV / Excel)"):
        csv_col_map = {
            "Rainfall_t1": "Rainfall (t-1)",
            "Cayenne_t1": "Cayenne (t-1)",
            "RedChili_t1": "RedChili (t-1)",
            "RainyDays_t1": "RainyDays (t-1)",
            "Inflation_t1": "Inflation (t-1)",
            "Bulan_t": "Bulan (t)",
        }
        csv_aliases = {
            "Rainfall (t-1)": "Rainfall_t1",
            "Rainfall_t-1": "Rainfall_t1",
            "Curah Hujan (t-1)": "Rainfall_t1",
            "Cayenne (t-1)": "Cayenne_t1",
            "Cayenne_t-1": "Cayenne_t1",
            "Cabai Rawit (t-1)": "Cayenne_t1",
            "RedChili (t-1)": "RedChili_t1",
            "RedChili_t-1": "RedChili_t1",
            "Cabai Merah (t-1)": "RedChili_t1",
            "RainyDays (t-1)": "RainyDays_t1",
            "RainyDays_t-1": "RainyDays_t1",
            "Hari Hujan (t-1)": "RainyDays_t1",
            "Inflation (t-1)": "Inflation_t1",
            "Inflation_t-1": "Inflation_t1",
            "Inflasi (t-1)": "Inflation_t1",
            "Bulan (t)": "Bulan_t",
            "Bulan Target (t)": "Bulan_t",
        }
        st.caption(
            "Kolom wajib pada file: "
            + ", ".join(f"`{csv_col_map.get(col, col)}` ({FEATURE_LABELS.get(col, col)})" for col in feature_cols)
        )
        template_df = pd.DataFrame(
            [
                {"Rainfall (t-1)": 322.0, "Cayenne (t-1)": 57845, "RedChili (t-1)": 41250, "RainyDays (t-1)": 24, "Inflation (t-1)": 1.74, "Bulan (t)": 1},
                {"Rainfall (t-1)": 237.6, "Cayenne (t-1)": 67284, "RedChili (t-1)": 45818, "RainyDays (t-1)": 16, "Inflation (t-1)": 0.77, "Bulan (t)": 2},
                {"Rainfall (t-1)": 162.3, "Cayenne (t-1)": 72229, "RedChili (t-1)": 46099, "RainyDays (t-1)": 13, "Inflation (t-1)": 1.00, "Bulan (t)": 3},
            ]
        )
        st.download_button(
            "Download Contoh Template CSV",
            template_df.to_csv(index=False).encode("utf-8"),
            file_name="prediksi_jan_mar.csv",
            mime="text/csv",
        )
        up = st.file_uploader("Upload file `.xlsx` atau `.csv`", type=["xlsx", "csv"])
        if up is not None:
            df_batch = pd.read_excel(up) if up.name.endswith(".xlsx") else pd.read_csv(up)
            df_batch = df_batch.rename(columns={c: csv_aliases.get(str(c).strip(), str(c).strip()) for c in df_batch.columns})
            missing = [csv_col_map.get(c, c) for c in feature_cols if c not in df_batch.columns]
            if missing:
                st.error(f"Kolom berikut belum ada di file Anda: {missing}")
            else:
                df_batch["Prediksi_Cabai_Merah (Rp)"] = np.round(
                    final_model.predict(df_batch[feature_cols]), 0
                )
                row_labels = [
                    f"Baris {i + 1} ({NAMA_BULAN.get(int(b), str(b))[:3]})"
                    for i, b in enumerate(df_batch["Bulan_t"])
                ]
                fig_batch = go.Figure()
                fig_batch.add_trace(
                    go.Scatter(
                        x=row_labels,
                        y=df_batch["RedChili_t1"],
                        mode="lines+markers",
                        name="Cabai Merah (t-1)",
                        line=dict(color="#475569", width=2.5),
                        marker=dict(size=7),
                    )
                )
                fig_batch.add_trace(
                    go.Scatter(
                        x=row_labels,
                        y=df_batch["Prediksi_Cabai_Merah (Rp)"],
                        mode="lines+markers",
                        name="Prediksi (t)",
                        line=dict(color="#BF303B", width=2.8, dash="dash"),
                        marker=dict(size=8, symbol="diamond"),
                    )
                )
                style_plotly_chart(fig_batch, is_currency=True, height=320)
                st.plotly_chart(fig_batch, width="stretch")
                st.dataframe(
                    df_batch,
                    width="stretch",
                    hide_index=True,
                    column_config={
                        "Rainfall_t1": st.column_config.NumberColumn("Rainfall (t-1)", format="%.1f mm"),
                        "Cayenne_t1": st.column_config.NumberColumn("Cabai Rawit (t-1)", format="Rp %d"),
                        "RedChili_t1": st.column_config.NumberColumn("Cabai Merah (t-1)", format="Rp %d"),
                        "RainyDays_t1": st.column_config.NumberColumn("Hari Hujan (t-1)", format="%d hari"),
                        "Inflation_t1": st.column_config.NumberColumn("Inflasi (t-1)", format="%.2f%%"),
                        "Bulan_t": st.column_config.NumberColumn("Bulan (t)", format="%d"),
                        "Prediksi_Cabai_Merah (Rp)": st.column_config.NumberColumn("Prediksi Cabai Merah (t)", format="Rp %d"),
                    },
                )
                df_export = df_batch.rename(columns=csv_col_map)
                st.download_button(
                    "Download Hasil Prediksi (CSV)",
                    df_export.to_csv(index=False).encode("utf-8"),
                    file_name="hasil_prediksi_cabai.csv",
                    mime="text/csv",
                )


# --- Halaman 3: Evaluasi Model Random Forest ---
elif active_page == "eval":
    render_header(
        "Validasi & Akurasi",
        "Evaluasi model",
        "Perbandingan performa prediksi model terhadap harga aktual sepanjang 2023 menggunakan skema latih 2016–2022 (83 bulan) dan uji 2023 (12 bulan).",
    )

    render_kpi_row(
        [
            {"label": "MAE (Rata-rata Error)", "value": format_rp(metrics["MAE"])},
            {"label": "RMSE", "value": format_rp(metrics["RMSE"])},
            {
                "label": "MAPE (Persentase Error)",
                "value": format_pct(metrics["MAPE"]),
                "hint": "Kategori sangat akurat (<10%)",
                "tone": "pos",
            },
            {"label": "R² Score", "value": f"{metrics['R2']:.4f}"},
        ]
    )

    st.markdown(
        f"""
        <div class="insight-box">
            <strong>Cara Membaca Metrik:</strong> Nilai <strong>MAPE {format_pct(metrics['MAPE'])}</strong>
            menunjukkan rata-rata selisih prediksi hanya sekitar <strong>{format_rp(metrics['MAE'])}</strong>
            per kilogram (kategori <em>sangat akurat</em> karena di bawah 10%) dengan <strong>R² positif ({metrics['R2']:.4f})</strong>
            menggunakan 6 fitur khusus cabai, cuaca, dan inflasi.
            <br><span style="color:#57534E;font-size:0.85rem;">Parameter terbaik (GridSearchCV + TimeSeriesSplit): <code>{best_params}</code></span>
        </div>
        """,
        unsafe_allow_html=True,
    )

    col_a, col_b = st.columns([3, 2])
    with col_a:
        st.subheader("Aktual vs Prediksi (Jan – Des 2023)")
        fig_eval = go.Figure()
        fig_eval.add_trace(
            go.Scatter(
                x=test_results["Bulan"],
                y=test_results["Aktual (Rp)"],
                mode="lines+markers",
                name="Harga Aktual",
                line=dict(color="#1C1917", width=3),
                marker=dict(size=7),
            )
        )
        fig_eval.add_trace(
            go.Scatter(
                x=test_results["Bulan"],
                y=test_results["Prediksi (Rp)"],
                mode="lines+markers",
                name="Prediksi Random Forest",
                line=dict(color="#BF303B", width=3, dash="dash"),
                marker=dict(size=7, symbol="square"),
            )
        )
        style_plotly_chart(fig_eval, is_currency=True, height=380)
        fig_eval.update_xaxes(title_text="Bulan (2023)")
        st.plotly_chart(fig_eval, width="stretch")

    with col_b:
        st.subheader("Faktor Paling Berpengaruh")
        imp_df = pd.DataFrame(
            {
                "Fitur": [FEATURE_LABELS.get(c, c) for c in feature_cols],
                "Importance": eval_model.feature_importances_,
            }
        ).sort_values("Importance", ascending=True)
        fig_imp = px.bar(
            imp_df,
            x="Importance",
            y="Fitur",
            orientation="h",
            color_discrete_sequence=["#BF303B"],
        )
        style_plotly_chart(fig_imp, is_currency=False, height=380)
        fig_imp.update_xaxes(title_text="Bobot Kepentingan", tickformat=".0%")
        fig_imp.update_yaxes(title_text="", gridcolor="rgba(0,0,0,0)")
        st.plotly_chart(fig_imp, width="stretch")

    st.subheader("Tabel Detail Hasil Uji 2023")
    st.dataframe(
        test_results,
        width="stretch",
        hide_index=True,
        column_config={
            "Bulan": st.column_config.TextColumn("Bulan"),
            "Aktual (Rp)": st.column_config.NumberColumn("Harga Aktual", format="Rp %d"),
            "Prediksi (Rp)": st.column_config.NumberColumn("Prediksi RF", format="Rp %d"),
            "Selisih Absolut (Rp)": st.column_config.NumberColumn("Selisih Absolut", format="Rp %d"),
            "APE (%)": st.column_config.NumberColumn("APE (%)", format="%.2f%%"),
        },
    )
    st.download_button(
        "Download Tabel Evaluasi 2023 (CSV)",
        test_results.to_csv(index=False).encode("utf-8"),
        file_name="evaluasi_rf_2023.csv",
        mime="text/csv",
    )


# --- Halaman 4: Data Historis ---
elif active_page == "history":
    render_header(
        "Basis Data",
        "Data historis cabai",
        "Jelajahi seluruh catatan harga bulanan, curah hujan, hari hujan, dan inflasi yang digunakan untuk melatih model.",
    )

    tahun_list = sorted(df_raw["Month"].dt.year.unique().tolist())
    tahun_pilih = st.multiselect("Filter Tahun:", tahun_list, default=tahun_list)

    df_filtered = df_raw[df_raw["Month"].dt.year.isin(tahun_pilih)].copy()

    if df_filtered.empty:
        st.warning("Pilih minimal satu tahun untuk menampilkan data.")
    else:
        render_kpi_row(
            [
                {"label": "Jumlah Data", "value": f"{len(df_filtered)} Bulan"},
                {
                    "label": "Rata-rata Cabai Merah",
                    "value": format_rp(df_filtered["Red Chili Price (Rp)"].mean()),
                },
                {
                    "label": "Harga Terendah",
                    "value": format_rp(df_filtered["Red Chili Price (Rp)"].min()),
                },
                {
                    "label": "Harga Tertinggi",
                    "value": format_rp(df_filtered["Red Chili Price (Rp)"].max()),
                },
            ]
        )

        df_view = df_filtered.copy()
        df_view["Month"] = df_view["Month"].dt.strftime("%Y-%m")

        st.dataframe(
            df_view,
            width="stretch",
            hide_index=True,
            column_config={
                "Month": st.column_config.TextColumn("Bulan"),
                "Rainfall (mm)": st.column_config.NumberColumn("Curah Hujan (mm)", format="%.1f mm"),
                "Cayenne Price (Rp)": st.column_config.NumberColumn("Cabai Rawit", format="Rp %d"),
                "Red Chili Price (Rp)": st.column_config.NumberColumn("Cabai Merah", format="Rp %d"),
                "Number of Rainy Days": st.column_config.NumberColumn("Hari Hujan", format="%d hari"),
                "Inflation": st.column_config.NumberColumn("Inflasi", format="%.2f%%"),
            },
        )
        st.download_button(
            "Download Data Terfilter (CSV)",
            df_view.to_csv(index=False).encode("utf-8"),
            file_name="dataset_cabai_filtered.csv",
            mime="text/csv",
        )

        with st.expander("Statistik Deskriptif Lengkap"):
            st.dataframe(df_filtered.drop(columns=["Month"]).describe().round(2), width="stretch")
