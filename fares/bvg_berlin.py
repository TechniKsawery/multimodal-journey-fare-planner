"""Szacowanie ceny segmentu komunikacji miejskiej BVG / VBB Berlin."""

import re

from ._data_loading import load
from ._dzieci_do_6 import bezplatne_dziecko, dziecko_ponizej_6
from .model import Carrier, PriceEstimate, PriceType, Segment

_ISO = re.compile(r"\d{4}-\d{2}-\d{2}")
_TABLE = load("bvg_berlin.json")
_BILETY = sorted(_TABLE["bilety_czasowe"], key=lambda b: b["wazny_min"])
_2027 = _TABLE["taryfa_od_2027"]
_BILETY_2027 = sorted(_2027["bilety_czasowe"], key=lambda b: b["wazny_min"])


def _cennik(travel_date: str | None) -> tuple[list[dict], dict, str]:
    """Cennik na dzień przejazdu: od obowiazuje_od nowego cennika VBB (1.01.2027) jego ceny.
    Bez daty (albo przy błędnej) zostaje cennik 2026, żeby wynik nie zależał od zegara."""
    if travel_date and travel_date >= _2027["obowiazuje_od"] and _ISO.fullmatch(travel_date):
        return _BILETY_2027, _2027, "2027"
    return _BILETY, _TABLE, "2026"


def _pl(kwota: float) -> str:
    return f"{kwota:.2f}".replace(".", ",")


def _wskazowka_wielokrotna(bilet: dict, ulgowy: bool) -> str:
    """Podpowiedź o tańszych biletach na kilka przejazdów (4-Fahrten-Karte, 24-Stunden-Karte).
    Tylko opis: kwota przejazdu zostaje ceną biletu jednorazowego."""
    klucz = "ulgowy" if ulgowy else "normalny"
    czesci = []
    cztery = bilet.get("cztery_przejazdy", {}).get(klucz)
    if cztery is not None:
        czesci.append(f"4-Fahrten-Karte {_pl(cztery)} € (ok. {_pl(cztery / 4)} € za przejazd)")
    doba = bilet.get("doba", {}).get(klucz)
    if doba is not None:
        czesci.append(f"24-Stunden-Karte {_pl(doba)} €")
    if not czesci:
        return ""
    return " Przy kilku przejazdach taniej: " + " lub ".join(czesci) + "."


def _wybierz_bilet(
    duration_min: float, strefa: str | None = None, bilety: list[dict] | None = None
) -> dict:
    """Najkrótszy wystarczający bilet wg czasu jazdy. Dla odcinka ze strefy C (strefa="ABC",
    np. lotnisko BER) tylko bilet ABC — AB i Kurzstrecke dobierane po samym czasie jazdy nie
    sprawdzają strefy, a AB nie obowiązuje poza Berlinem (data/fares/bvg_berlin.json::_uwaga)."""
    bilety = bilety or _BILETY
    if strefa == "ABC":
        return next(b for b in bilety if b["strefa"] == "ABC")
    for bilet in bilety:
        if duration_min <= bilet["wazny_min"]:
            return bilet
    return bilety[-1]


def estimate(segment: Segment) -> PriceEstimate:
    if segment.carrier is not Carrier.BVG_BERLIN:
        raise ValueError(f"nieprawidłowy przewoźnik dla kalkulatora BVG Berlin: {segment.carrier}")
    if segment.ride_duration_min is None:
        raise ValueError("BVG Berlin (taryfa czasowa): ride_duration_min jest wymagane")

    if dziecko_ponizej_6(segment):
        return bezplatne_dziecko(segment, _TABLE)

    bilety, zrodlo, rok = _cennik(segment.travel_date)
    bilet = _wybierz_bilet(segment.ride_duration_min, segment.tariff_zone, bilety)
    schwerbehindert = segment.discounts.bvg_berlin_schwerbehindert
    wiek_ulgowy = segment.discounts.age is not None and 6 <= segment.discounts.age <= 14
    ulgowy = segment.discounts.bvg_berlin_ulgowy or wiek_ulgowy
    if schwerbehindert:
        amount = 0.0
        typ_biletu = "bezpłatny (Schwerbehindertenausweis + Wertmarke)"
    elif ulgowy:
        amount = bilet["ulgowy"]
        typ_biletu = "ulgowy (Ermäßigungstarif)"
    else:
        amount = bilet["normalny"]
        typ_biletu = "normalny"
    przekroczono = segment.ride_duration_min > bilet["wazny_min"]

    return PriceEstimate(
        carrier=Carrier.BVG_BERLIN,
        amount=amount,
        currency=_TABLE["waluta"],
        price_type=PriceType.ESTIMATE if przekroczono else PriceType.OFFICIAL,
        breakdown={
            "relacja": f"{segment.origin} <-> {segment.destination}",
            "czas_jazdy_min": segment.ride_duration_min,
            "bilet_wazny_min": bilet["wazny_min"],
            "typ_biletu": typ_biletu,
            "strefa": bilet.get("strefa", "AB"),
            "zrodlo_url": zrodlo.get("zrodlo_url"),
            "data_weryfikacji": zrodlo.get("data_weryfikacji"),
        },
        notes=(
            f"Taryfa BVG/VBB Berlin ({_TABLE['nazwa_przewoznika']}, ważna od 1.01.{rok}): dobrano "
            f"bilet {bilet['strefa']} (ważny {bilet['wazny_min']} min)."
            + (
                " Odcinek zaczyna się lub kończy w strefie C (lotnisko BER) — bilet AB tam nie "
                "obowiązuje, potrzebny ABC."
                if segment.tariff_zone == "ABC"
                else ""
            )
            + (
                f" Czas jazdy ({segment.ride_duration_min:.0f} min) przekracza najdłuższy dostępny "
                f"bilet ({bilet['wazny_min']} min) — cena to szacunek."
                if przekroczono
                else ""
            )
            + (_wskazowka_wielokrotna(bilet, ulgowy) if amount > 0 else "")
            + (
                " Taryfa ulgowa z wieku (Ermäßigungstarif 6-14 lat)."
                if wiek_ulgowy and not segment.discounts.bvg_berlin_ulgowy and not schwerbehindert
                else ""
            )
        ),
    )
