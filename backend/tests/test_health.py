def test_health(client):
    assert client.get("/api/health").json() == {"ok": True}


def test_interface_pages_and_missing_files(client, tmp_path, monkeypatch):
    """Trang con tải lại vẫn mở được; file giao diện không còn (bản cũ) thì báo không có, không trả trang chính."""
    from app import main
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<title>Sổ biên bản thử nghiệm</title>", encoding="utf-8")
    (tmp_path / "assets" / "app.js").write_text("ok", encoding="utf-8")
    monkeypatch.setattr(main, "DIST", tmp_path.resolve())
    assert "Sổ biên bản" in client.get("/thiet-bi").text
    assert client.get("/assets/app.js").text == "ok"
    r = client.get("/assets/pdf.worker-cu.mjs")
    assert r.status_code == 404 and "Tải lại trang" in r.json()["detail"]
    assert client.get("/api/khong-co").status_code == 404
