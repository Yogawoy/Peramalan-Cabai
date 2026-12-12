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
    page_icon="🌶️",
    layout="wide",
    initial_sidebar_state="expanded",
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
    "Cabai Merah": "#C83E2B",
    "Cabai Rawit": "#D97706",
}

NAV_ITEMS = [
    ("dashboard", "Dashboard"),
    ("predict", "Simulasi Prediksi"),
    ("eval", "Evaluasi Model"),
    ("history", "Data Historis"),
]


def inject_styles() -> None:
    """Menerapkan sidebar nav web tanpa radio opsi, cegah overlap header, dan rapikan KPI."""
    st.markdown(
        """
        <style>
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

        html, body, [class*="css"] {
            font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
            color: #1C1917;
        }

        /* Sembunyikan hanya tombol Deploy & petunjuk form, biarkan tombol buka/tutup sidebar tetap muncul */
        [data-testid="stAppDeployButton"],
        [data-testid="InputInstructions"] {
            display: none !important;
        }
        [data-testid="stHeader"] {
            background: transparent;
        }

        .block-container {
            padding-top: 3.2rem;
            padding-bottom: 3rem;
            max-width: 1180px;
        }

        /* Sidebar bergaya web navbar vertikal (tanpa lingkaran radio opsi) */
        [data-testid="stSidebar"] {
            border-right: 1px solid #E6E1D8;
        }
        [data-testid="stSidebar"] [data-testid="stSidebarUserContent"] {
            padding-top: 1.5rem;
        }
        .nav-brand {
            display: flex;
            align-items: center;
            gap: 0.65rem;
            margin-bottom: 1.1rem;
        }
        .nav-logo {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 34px;
            height: 34px;
            border-radius: 8px;
            background-color: #C83E2B;
            color: #FFFFFF;
            font-size: 1.05rem;
            flex-shrink: 0;
        }
        .nav-title {
            font-size: 1rem;
            font-weight: 700;
            color: #1C1917;
            line-height: 1.15;
        }
        .nav-sub {
            font-size: 0.74rem;
            color: #78716C;
            line-height: 1.25;
        }
        .nav-section-label {
            font-size: 0.7rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: #78716C;
            margin: 0.25rem 0 0.5rem 0;
        }
        [data-testid="stSidebarUserContent"] button {
            display: flex;
            justify-content: flex-start !important;
            text-align: left;
            border-radius: 8px;
            padding: 0.55rem 0.85rem;
            font-size: 0.88rem;
            font-weight: 600;
            box-shadow: none;
            margin-bottom: 0.15rem;
        }
        [data-testid="stSidebarUserContent"] button > div,
        [data-testid="stSidebarUserContent"] button p {
            width: 100%;
            text-align: left;
        }
        [data-testid="stSidebarUserContent"] button[kind="secondary"] {
            background-color: transparent;
            border: 1px solid transparent;
            color: #44403C;
        }
        [data-testid="stSidebarUserContent"] button[kind="secondary"]:hover {
            background-color: #E7E2D8;
            color: #1C1917;
            border-color: #DDD6C9;
        }
        [data-testid="stSidebarUserContent"] button[kind="primary"] {
            background-color: #1C1917;
            border: 1px solid #1C1917;
            color: #FFFFFF;
        }
        .sidebar-badge {
            background-color: #FFFFFF;
            border: 1px solid #E6E1D8;
            border-radius: 10px;
            padding: 0.85rem 1rem;
            font-size: 0.82rem;
            line-height: 1.65;
            color: #292524;
        }
        .sidebar-badge-title {
            font-size: 0.72rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #78716C;
            margin-bottom: 0.35rem;
        }
        .status-dot {
            display: inline-block;
            width: 7px;
            height: 7px;
            border-radius: 999px;
            background-color: #16A34A;
            margin-right: 0.35rem;
        }

        /* Header halaman */
        .page-header {
            padding-bottom: 1rem;
            margin-bottom: 1.25rem;
            border-bottom: 1px solid #E6E1D8;
        }
        .page-kicker {
            font-size: 0.74rem;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            color: #C83E2B;
            margin-bottom: 0.3rem;
        }
        .page-title {
            font-size: 1.75rem;
            font-weight: 700;
            letter-spacing: -0.02em;
            color: #1C1917;
            margin: 0;
            line-height: 1.2;
        }
        .page-subtitle {
            font-size: 0.93rem;
            color: #57534E;
            margin-top: 0.4rem;
            margin-bottom: 0;
            line-height: 1.5;
        }

        /* Kartu KPI custom agar teks tidak terpotong & tanpa panah palsu */
        .kpi-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
            gap: 0.9rem;
            margin-bottom: 1rem;
        }
        .kpi-card {
            background-color: #FFFFFF;
            border: 1px solid #E6E1D8;
            border-radius: 10px;
            padding: 1rem 1.15rem;
        }
        .kpi-label {
            font-size: 0.76rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: #78716C;
            margin-bottom: 0.35rem;
        }
        .kpi-value {
            font-family: 'JetBrains Mono', monospace;
            font-variant-numeric: tabular-nums;
            font-size: 1.45rem;
            font-weight: 600;
            color: #1C1917;
            line-height: 1.2;
            margin-bottom: 0.35rem;
        }
        .kpi-hint {
            font-size: 0.8rem;
            color: #57534E;
            line-height: 1.35;
        }
        .kpi-hint-neg {
            color: #B91C1C;
            font-weight: 500;
        }
        .kpi-hint-pos {
            color: #047857;
            font-weight: 500;
        }

        /* Kotak insight & penjelasan */
        .insight-box {
            background-color: #F5F2EB;
            border: 1px solid #E6E1D8;
            border-radius: 10px;
            padding: 0.95rem 1.15rem;
            margin: 0.5rem 0 1.4rem 0;
            font-size: 0.91rem;
            line-height: 1.6;
            color: #292524;
        }

        /* Kartu hasil prediksi utama */
        .pred-card {
            background-color: #FFFFFF;
            border: 1px solid #E6E1D8;
            border-left: 5px solid #C83E2B;
            border-radius: 10px;
            padding: 1.2rem 1.35rem;
            margin-bottom: 0.9rem;
        }
        .pred-label {
            font-size: 0.76rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #78716C;
            margin-bottom: 0.25rem;
        }
        .pred-value {
            font-family: 'JetBrains Mono', monospace;
            font-variant-numeric: tabular-nums;
            font-size: 1.75rem;
            font-weight: 700;
            color: #1C1917;
            line-height: 1.2;
            margin: 0.15rem 0 0.55rem 0;
            white-space: nowrap;
        }
        .pred-unit {
            font-size: 0.95rem;
            font-weight: 500;
            color: #78716C;
        }
        .pred-pill {
            display: inline-block;
            font-size: 0.8rem;
            font-weight: 600;
            padding: 0.25rem 0.65rem;
            border-radius: 6px;
            font-variant-numeric: tabular-nums;
        }
        .pill-up {
            background-color: #FEF2F2;
            color: #B91C1C;
            border: 1px solid #FECACA;
        }
        .pill-down {
            background-color: #ECFDF5;
            color: #047857;
            border: 1px solid #A7F3D0;
        }
        .pill-flat {
            background-color: #F5F5F4;
            color: #44403C;
            border: 1px solid #E7E5E4;
        }

        .section-caption {
            font-size: 0.78rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #44403C;
            margin-top: 0.4rem;
            margin-bottom: 0.4rem;
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_navbar(metrics: dict, best_params: dict) -> str:
    """Merender navigasi sidebar bergaya menu web (tanpa radio opsi)."""
    if "active_page" not in st.session_state:
        st.session_state["active_page"] = "dashboard"

    with st.sidebar:
        st.markdown(
            """
            <div class="nav-brand">
                <span class="nav-logo">🌶️</span>
                <div>
                    <div class="nav-title">SiPeramalan Cabai</div>
                    <div class="nav-sub">Random Forest Forecasting</div>
                </div>
            </div>
            <div class="nav-section-label">Menu Navigasi</div>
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
            ):
                st.session_state["active_page"] = page_id
                st.rerun()

        st.divider()
        st.markdown(
            f"""
            <div class="sidebar-badge">
                <div class="sidebar-badge-title"><span class="status-dot"></span>Spesifikasi Model</div>
                • Metode: <strong>Random Forest</strong><br>
                • Jumlah Pohon: <code>{best_params.get('n_estimators', '-')}</code><br>
                • Max Depth: <code>{best_params.get('max_depth', '-')}</code><br>
                • MAPE Uji 2023: <strong>{format_pct(metrics['MAPE'])}</strong><br>
                • Data: Jan 2016 – Des 2023 (96 bln)
            </div>
            """,
            unsafe_allow_html=True,
        )

    return st.session_state["active_page"]


def render_header(kicker: str, title: str, subtitle: str) -> None:
    st.markdown(
        f"""
        <div class="page-header">
            <div class="page-kicker">{kicker}</div>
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
        font=dict(family="Plus Jakarta Sans, sans-serif", color="#1C1917", size=12),
        height=height,
        margin=dict(l=16, r=16, t=44, b=16),
        hovermode="x unified",
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="left", x=0, title_text=""),
    )
    fig.update_xaxes(showgrid=False, linecolor="#E6E1D8")
    yaxis_cfg = dict(gridcolor="#EFECE6", zerolinecolor="#E6E1D8")
    if is_currency:
        yaxis_cfg.update(tickprefix="Rp ", separatethousands=True)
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
            <strong>Insight Cepat:</strong> Sepanjang 2016–2023, harga Cabai Merah berada di rata-rata
            <strong>{format_rp(avg_red)}/kg</strong> dengan titik terendah
            <strong>{format_rp(df_raw.loc[min_idx, 'Red Chili Price (Rp)'])}</strong>
            ({df_raw.loc[min_idx, 'Month'].strftime('%b %Y')}) dan puncak tertinggi
            <strong>{format_rp(df_raw.loc[max_idx, 'Red Chili Price (Rp)'])}</strong>
            ({df_raw.loc[max_idx, 'Month'].strftime('%b %Y')}). Model Random Forest mencapai
            tingkat kesalahan rata-rata <strong>{format_pct(metrics['MAPE'])}</strong> pada data uji 2023.
        </div>
        """,
        unsafe_allow_html=True,
    )

    st.subheader("Tren Harga Komoditas (2016 – 2023)")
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
        style_plotly_chart(fig_harga, is_currency=True, height=400)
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
            color_discrete_sequence=["#2563EB"],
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
            color_discrete_sequence=["#D97706"],
            labels={"Month": "Bulan", "Inflation": "Inflasi (%)"},
        )
        style_plotly_chart(fig_inf, is_currency=False, height=300)
        fig_inf.update_yaxes(title_text="%")
        st.plotly_chart(fig_inf, width="stretch")


# --- Halaman 2: Prediksi Harga (Simulasi) ---
elif active_page == "predict":
    render_header(
        "Simulasi Peramalan",
        "Prediksi Harga Cabai Merah Bulan Berikutnya",
        "Masukkan kondisi komoditas dan cuaca bulan berjalan (t-1) serta bulan target (t) untuk menghasilkan estimasi harga dari 200 pohon Random Forest.",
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

    st.caption(
        f"Acuan aktif: **{NAMA_BULAN[row_sel['Month'].month]} {row_sel['Month'].year}** "
        f"→ Target Prediksi: **{NAMA_BULAN[next_month]} {next_year}**"
    )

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
        st.markdown('<div class="section-caption">1. Harga Cabai Bulan Ini (t-1)</div>', unsafe_allow_html=True)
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

        st.markdown('<div class="section-caption">2. Faktor Cuaca, Inflasi (t-1) & Target Waktu (t)</div>', unsafe_allow_html=True)
        w1, w2, w3, w4 = st.columns(4)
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

        st.form_submit_button("Hitung Prediksi Harga", type="primary", width="stretch")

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
                <div class="pred-label">Estimasi Harga Cabai Merah — Bulan {NAMA_BULAN[bulan_t]}</div>
                <div class="pred-value">{format_rp(prediksi)} <span class="pred-unit">/ kg</span></div>
                <span class="pred-pill {pill_cls}">{arah_teks}</span>
            </div>
            """,
            unsafe_allow_html=True,
        )
        render_kpi_row(
            [
                {
                    "label": "Rentang Output 200 Pohon",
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
        next_date = init_vals["context_end"] + pd.DateOffset(months=1)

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
                line=dict(color="#C83E2B", width=3, dash="dot"),
                marker=dict(size=11, color="#C83E2B", symbol="diamond"),
            )
        )
        st.subheader("Posisi Prediksi terhadap Tren 12 Bulan Terakhir")
        style_plotly_chart(fig_ctx, is_currency=True, height=330)
        st.plotly_chart(fig_ctx, width="stretch")

    with st.expander("Lihat Sebaran Output 200 Pohon Decision Tree"):
        fig_hist = px.histogram(
            x=tree_preds,
            nbins=20,
            color_discrete_sequence=["#78716C"],
            labels={"x": "Prediksi per Pohon (Rp)", "y": "Jumlah Pohon"},
        )
        fig_hist.add_vline(
            x=prediksi,
            line_dash="dash",
            line_color="#C83E2B",
            annotation_text=f"Rata-rata RF: {format_rp(prediksi)}",
        )
        style_plotly_chart(fig_hist, is_currency=False, height=280)
        fig_hist.update_xaxes(tickprefix="Rp ", separatethousands=True)
        fig_hist.update_yaxes(title_text="Jumlah Pohon")
        st.plotly_chart(fig_hist, width="stretch")

    with st.expander("Prediksi Banyak Sekaligus (Upload CSV / Excel)"):
        st.caption(
            "Kolom wajib pada file: "
            + ", ".join(f"`{col}` ({FEATURE_LABELS.get(col, col)})" for col in feature_cols)
        )
        up = st.file_uploader("Upload file `.xlsx` atau `.csv`", type=["xlsx", "csv"])
        if up is not None:
            df_batch = pd.read_excel(up) if up.name.endswith(".xlsx") else pd.read_csv(up)
            missing = [c for c in feature_cols if c not in df_batch.columns]
            if missing:
                st.error(f"Kolom berikut belum ada di file Anda: {missing}")
            else:
                df_batch["Prediksi_Cabai_Merah (Rp)"] = np.round(
                    final_model.predict(df_batch[feature_cols]), 0
                )
                st.dataframe(df_batch, width="stretch")
                st.download_button(
                    "Download Hasil Prediksi (CSV)",
                    df_batch.to_csv(index=False).encode("utf-8"),
                    file_name="hasil_prediksi_cabai.csv",
                    mime="text/csv",
                )


# --- Halaman 3: Evaluasi Model Random Forest ---
elif active_page == "eval":
    render_header(
        "Validasi & Akurasi",
        "Evaluasi Model Random Forest (Data Uji 2023)",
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
                line=dict(color="#C83E2B", width=3, dash="dash"),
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
            color_discrete_sequence=["#C83E2B"],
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
        "Data Historis Komoditas Cabai (2016–2023)",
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
