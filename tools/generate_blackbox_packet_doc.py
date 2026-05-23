from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "黑箱拆解_vs_抓包分析差异说明.docx"


def set_run_font(run, size=10.5, bold=False, color=None):
    run.bold = bold
    run.font.name = "Microsoft YaHei"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    run.font.size = Pt(size)
    if color:
        run.font.color.rgb = RGBColor(*color)


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_text(cell, text, bold=False, color=None):
    cell.text = ""
    p = cell.paragraphs[0]
    r = p.add_run(text)
    set_run_font(r, bold=bold, color=color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_heading(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    for run in p.runs:
        set_run_font(run, size=16 if level == 1 else 13, bold=True)
    return p


def add_para(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.line_spacing = 1.25
    r = p.add_run(text)
    set_run_font(r)
    return p


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.line_spacing = 1.2
        r = p.add_run(item)
        set_run_font(r)


def add_table(doc, headers, rows):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, header in enumerate(headers):
        set_cell_text(table.rows[0].cells[i], header, bold=True, color=(255, 255, 255))
        set_cell_shading(table.rows[0].cells[i], "1F4E79")
    for row in rows:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            set_cell_text(cells[i], value)
    doc.add_paragraph()
    return table


def build_doc():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.2)

    styles = doc.styles
    styles["Normal"].font.name = "Microsoft YaHei"
    styles["Normal"]._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    styles["Normal"].font.size = Pt(10.5)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(18)
    r = p.add_run("黑箱拆解 vs 抓包分析\n差异说明")
    set_run_font(r, size=24, bold=True, color=(31, 78, 121))

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("适用于小程序竞品分析、重构评估与接口行为梳理")
    set_run_font(r, size=12)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(f"日期：{date.today().isoformat()}")
    set_run_font(r)

    doc.add_page_break()

    add_heading(doc, "1. 核心结论")
    add_para(
        doc,
        "黑箱拆解主要回答“产品表面有哪些功能、用户如何使用、页面如何组织”；"
        "抓包分析主要回答“前端实际如何请求后端、数据如何流转、接口和状态如何设计”。",
    )
    add_para(
        doc,
        "两者不是替代关系，而是互补关系。黑箱拆解适合先建立产品和业务地图，"
        "抓包分析适合进一步验证业务链路、接口字段和状态流转。",
    )

    add_heading(doc, "2. 能看到的数据差异")
    add_table(
        doc,
        ["维度", "黑箱拆解", "抓包分析"],
        [
            ["页面结构", "可以通过截图和点击路径完整整理", "可验证页面加载时调用了哪些接口"],
            ["功能模块", "能判断用户可见功能", "能判断功能背后的服务模块和接口依赖"],
            ["字段信息", "只能看到页面展示字段", "能看到接口返回中的展示字段、隐藏字段、状态字段"],
            ["业务流程", "根据操作体验推断流程", "通过接口调用顺序确认真实流程"],
            ["登录鉴权", "只能判断是否需要登录", "可观察 token、session、openid 绑定、401/403 等机制"],
            ["订单/支付", "只能看到页面状态和按钮", "可看到订单创建、预支付、支付回调前后的状态流转"],
            ["错误处理", "只能看到页面提示", "可看到错误码、错误消息、异常分支"],
            ["分页/筛选", "只能看交互表现", "可看到 page、pageSize、cursor、filter 等参数"],
            ["AI/报告", "只能看到最终结果", "可看到输入结构、返回结构、是否异步生成"],
            ["后端架构", "只能推测", "可从域名、路径、接口分组推断网关、模块边界和服务拆分"],
        ],
    )

    add_heading(doc, "3. 黑箱拆解的典型产出")
    add_bullets(
        doc,
        [
            "页面地图：包括首页、Tab、二级页面、详情页、弹窗和关键入口。",
            "用户流程：例如登录、评估、上传报告、查看结果、咨询、下单等路径。",
            "功能清单：按模块整理可见功能和优先级。",
            "展示字段：页面上实际出现的标题、状态、金额、时间、标签、按钮等。",
            "业务规则推断：例如是否需要登录、是否需要认证、是否存在审核、是否支持历史记录。",
            "重构参考：可形成产品原型、页面清单、模块边界和初步工作量评估。",
        ],
    )

    add_heading(doc, "4. 抓包分析的典型产出")
    add_bullets(
        doc,
        [
            "接口清单：真实 API 域名、路径、请求方法、请求头、参数和返回结构。",
            "接口调用链路：页面打开、按钮点击、提交表单时的实际请求顺序。",
            "数据模型参考：从返回 JSON 中提取实体字段、枚举值、状态码和嵌套结构。",
            "鉴权机制：token、session、过期处理、角色权限和接口访问限制。",
            "异常规则：业务错误码、失败提示、登录失效、权限不足、参数错误等。",
            "复杂流程验证：如支付、订单、报告生成、AI 问答、医生咨询、设备绑定等。",
        ],
    )

    add_heading(doc, "5. 对重构评估的影响")
    add_table(
        doc,
        ["评估项", "仅黑箱拆解", "加入抓包分析后的变化"],
        [
            ["开发范围", "能确定页面和功能范围", "能进一步确定接口数量、字段复杂度和状态流转"],
            ["工作量估算", "偏产品视角，误差较大", "更接近真实开发量，尤其是后端和联调工作量"],
            ["数据表设计", "依赖经验建模", "可参考真实字段和关联关系，但仍需重新设计"],
            ["接口设计", "只能写草案", "可形成更接近真实业务的接口参考"],
            ["风险识别", "主要识别功能风险", "可识别鉴权、签名、异步任务、支付状态等技术风险"],
            ["还原程度", "适合同类产品复刻", "适合高相似业务流程的重构评估"],
        ],
    )

    add_heading(doc, "6. 示例说明")
    add_para(doc, "以“过敏评估报告”为例，黑箱拆解通常只能得到：页面存在评估分数、风险等级、建议内容、创建时间等展示信息。")
    add_para(
        doc,
        "抓包分析可能进一步得到：接口路径、请求方法、报告 ID、用户身份要求、返回字段、审核状态、"
        "风险等级枚举、建议数组结构，以及该结果是前端计算还是后端返回。",
    )
    add_para(doc, "因此，黑箱拆解更像产品说明书，抓包分析更像接口行为说明书。")

    add_heading(doc, "7. 适用场景建议")
    add_table(
        doc,
        ["目标", "是否需要抓包", "说明"],
        [
            ["做竞品功能分析", "不一定需要", "页面截图和流程记录通常已经足够。"],
            ["做同类 MVP", "不一定需要", "可按自身业务重新设计接口和数据结构。"],
            ["做较准确的重构估算", "建议需要", "可减少后端接口、状态机和权限逻辑的估算误差。"],
            ["分析支付/订单/咨询链路", "强烈建议", "这些流程的复杂度通常隐藏在接口状态流转中。"],
            ["分析 AI/报告生成", "建议需要", "有助于判断同步/异步、输入输出结构和结果存储方式。"],
            ["接手维护原系统", "仅抓包也不够", "仍必须取得源码、后台、数据库、部署和账号权限。"],
        ],
    )

    add_heading(doc, "8. 抓包的边界和注意事项")
    add_bullets(
        doc,
        [
            "抓包结果只能作为业务复杂度和接口行为参考，不应直接复制对方接口、字段命名或数据结构。",
            "不得绕过加密、签名、证书校验、反调试等安全保护措施。",
            "不得获取、保存或传播他人用户的个人信息、医疗数据、订单数据等敏感信息。",
            "如果是公司内部授权项目，应优先通过正规交接获取源码、接口文档、后台权限和数据库字典。",
            "医疗健康类产品涉及个人信息和敏感健康数据，分析和重构时需要保留隐私协议、授权说明和数据安全设计。",
        ],
    )

    add_heading(doc, "9. 推荐分析流程")
    add_bullets(
        doc,
        [
            "第一步：先做黑箱拆解，整理页面地图、用户流程、功能清单和可见字段。",
            "第二步：选择关键流程抓包，如登录、评估、报告上传、AI 问答、订单支付、医生咨询。",
            "第三步：将抓包结果归类为接口清单、字段字典、状态流转和异常码。",
            "第四步：基于业务目标重新设计自己的接口、数据表和技术架构。",
            "第五步：输出重构评估，包括功能范围、开发成本、风险点和依赖条件。",
        ],
    )

    add_heading(doc, "10. 最终判断")
    add_para(doc, "如果目标是做一个同类产品，黑箱拆解已经可以支持第一版产品设计。")
    add_para(doc, "如果目标是做更准确的重构评估，尤其涉及登录、支付、咨询、报告、AI、设备等复杂流程，抓包分析的价值会明显提高。")
    add_para(doc, "抓包分析的核心价值不是“照抄接口”，而是降低对业务状态、数据字段和后端复杂度的误判。")

    doc.save(OUT)
    return OUT


if __name__ == "__main__":
    print(build_doc())
