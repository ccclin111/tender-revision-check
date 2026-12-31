"""Compare our selected facts to four locally saved city pages. Python 3, no HTTP."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
NOTICES = ROOT / "cases" / "notices.json"
PAGES = {"8851423": "11531213", "8853423": "11531213",
         "8851751": "11531217", "8853642": "11531217"}
# Human-selected text anchors bound the scope of the form descriptions.
ANCHORS = {
    "8853423": ["投標須知及補充說明附件切結書1", "採購契約範本附記條款特別聲明附件1使用資通訊產品禁制事項同意書/切結書"],
    "8853642": ["工作內容說明書"],
}


class Fields(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lines = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "noscript", "template"}:
            self.hidden += 1

    def handle_endtag(self, tag):
        if tag in {"script", "style", "noscript", "template"}:
            self.hidden -= 1

    def handle_data(self, data):
        if not self.hidden:
            self.lines += [s.strip() for s in data.splitlines() if s.strip()]


def unique(items, key):
    if len(items) != 1:
        raise ValueError(f"{key} has {len(items)} matches")
    return items[0]


def extract(file, page):
    parser = Fields()
    parser.feed(file.read_text(encoding="utf-8-sig"))
    rows = parser.lines

    def field(name):
        start = f"[{name}]"
        return unique([s[len(start):].strip() for s in rows if s.startswith(start)], name)

    def boolean(name):
        return {"是": True, "否": False}[field(name)]

    if field("標案案號") != PAGES[page]:
        raise ValueError(f"unexpected tender in page {page}")
    amended = page in ANCHORS
    datekey = "公告日" if amended else "機關自定公告日"
    date = field(datekey)
    posted = unique([s.split("：")[-1] for s in rows if s.startswith("刊登日期：")], "post")
    budget = field("預算金額")
    if not re.fullmatch(r"\d{1,3}(,\d{3})*元", budget):
        raise ValueError("review budget")
    record = dict(page=page, agency=field("機關代碼"), case=field("標案案號"),
                  title=field("標案名稱"), posted=posted, date=date,
                  budgetTWD=int(budget.replace(",", "")[:-1]),
                  due=field("截止投標"), opening=field("開標時間"),
                  electronicCollection=boolean("是否提供電子領標"),
                  electronicSubmission=boolean("是否提供電子投標"))
    if amended:
        changes = unique([s.split("一、本採購案修改內容為")[-1] for s in rows
                          if "一、本採購案修改內容為" in s], "amendment")
        if changes.split("。")[0] != "及".join(ANCHORS[page]):
            raise ValueError("review item list against the agency text")
        if "請已電子領標之廠商請重新上網下載" not in changes:
            raise ValueError("review download instruction")
        if "並允許更正公告刊登日以前已投標或已將投標文件交郵遞之廠商，撤回其報價或更正有關之內容" not in changes:
            raise ValueError("review earlier submissions clause")
        record.update(revision=field("更正序號"), originalDate=field("原公告日"),
                      filesChanged=boolean("是否異動招標文件"), items=ANCHORS[page],
                      refresh="electronic-collectors", earlier="withdraw-quote-or-correct")
    else:
        if any(s.startswith("[更正序號]") for s in rows):
            raise ValueError("unanticipated amendment in baseline")
    return record


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path, help="local copies named <page>.html")
    cli.add_argument("--preview", action="store_true", help="show the selected fields")
    args = cli.parse_args()
    found = [extract(args.folder / f"{key}.html", key) for key in PAGES]
    if args.preview:
        print(json.dumps(found, ensure_ascii=False, indent=2))
    elif found != json.loads(NOTICES.read_text(encoding="utf8")):
        sys.exit("The selected values differ. Review the source pages. No changes saved.")
    else:
        print("4 Tainan pages matched the selected fields, document names and instructions.")


if __name__ == "__main__":
    main()
