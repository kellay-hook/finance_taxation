from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from sqlalchemy.orm import Session
from .crypto import encrypt
from .models import (
    AccountSet, ArchiveDocument, ArchiveVersion, Bill, Client, ClientContact, Contract, Credential, FilingTask, FixedAsset, FollowUp, Invoice, KnowledgeDoc, Lead, PayrollItem, PayrollRun, Plan, Receivable,
    Receipt, RiskEvent, Shareholder, Subscription, Tenant, User, Voucher, VoucherLine,
)
from .security import hash_password

def seed_database(db: Session) -> None:
    if db.query(Tenant).first():
        return

    tenant = Tenant(id="t1", name="云帆财税服务有限公司", tax_no="91130403MA0DEMO001", region="河北省·邯郸市", status="active", plan="专业版", expires_at=date(2027, 3, 31))
    db.add_all([
        tenant,
        Tenant(id="t2", name="邯郸市资峰企业管理", tax_no="91130424MA7F9A9G8K", region="河北省·邯郸市", status="active", plan="旗舰版", expires_at=date(2027, 1, 31)),
        Tenant(id="t3", name="燕赵企服（石家庄）", tax_no="91130104MA0DEMO003", region="河北省·石家庄市", status="trial", plan="专业版", expires_at=date(2026, 12, 19)),
        Tenant(id="t4", name="冀南创业服务中心", tax_no="91130402MA0DEMO004", region="河北省·邯郸市", status="suspended", plan="基础版", expires_at=date(2026, 11, 30)),
    ])
    db.flush()

    password = hash_password("demo123456")
    users = [
        User(id="u1", tenant_id="t1", name="白俊海", phone="13630806810", password_hash=password, role="tenant_admin", department="管理层"),
        User(id="u2", tenant_id="t1", name="张敏", phone="19333267718", password_hash=password, role="accountant", department="记账部"),
        User(id="u3", tenant_id="t1", name="王磊", phone="17731023188", password_hash=password, role="tax_filer", department="税务部"),
        User(id="u4", tenant_id="t1", name="连保国", phone="13800000000", password_hash=password, role="client_owner", department="客户"),
        User(id="u5", tenant_id="t1", name="陈云帆", phone="13900000001", password_hash=password, role="platform_admin", department="平台运营"),
        User(id="u6", tenant_id="t2", name="白俊海", phone="13900000002", password_hash=password, role="tenant_admin", department="管理层"),
        User(id="u7", tenant_id="t3", name="刘燕", phone="13900000003", password_hash=password, role="tenant_admin", department="管理层"),
        User(id="u8", tenant_id="t4", name="赵冀", phone="13900000004", password_hash=password, role="tenant_admin", department="管理层"),
    ]
    db.add_all(users)

    clients = [
        Client(id="c1", tenant_id="t1", name="河北恒锦科技有限公司", tax_no="91130403MAKAU9FR70", taxpayer_type="一般纳税人", industry="智能制造", region="邯郸市·丛台区", advisor="张敏", level="A", status="服务中", contact="连保国", phone="138****2318", tags=["重点客户", "高新"], completeness=92, contract_count=2, monthly_fee=3000, outstanding=0, credential_count=4, last_login="今天 09:12", created_at=date(2024, 1, 10)),
        Client(id="c2", tenant_id="t1", name="邯郸市伟鸿贸易有限公司", tax_no="91130403MA07KTJ37R", taxpayer_type="小规模纳税人", industry="批发零售", region="邯郸市·邯山区", advisor="李强", level="B", status="服务中", contact="王伟", phone="139****8802", tags=["稳定客户"], completeness=78, contract_count=1, monthly_fee=1200, outstanding=1200, credential_count=3, last_login="昨天 16:41", created_at=date(2024, 3, 2)),
        Client(id="c3", tenant_id="t1", name="邯郸松旗科技有限公司", tax_no="91130492MAKJ8FAK2P", taxpayer_type="一般纳税人", industry="信息技术", region="邯郸市·复兴区", advisor="张敏", level="A", status="服务中", contact="刘松", phone="137****1093", tags=["重点客户", "软件"], completeness=88, contract_count=2, monthly_fee=2800, outstanding=0, credential_count=4, last_login="今天 08:38", created_at=date(2024, 5, 18)),
        Client(id="c4", tenant_id="t1", name="河北锦荣志远物流有限公司", tax_no="91130402MAKG6RY35A", taxpayer_type="小规模纳税人", industry="交通运输", region="石家庄市·桥西区", advisor="王磊", level="B", status="服务中", contact="陈志远", phone="136****5621", tags=["跨区域"], completeness=64, contract_count=1, monthly_fee=1500, outstanding=3000, credential_count=3, last_login="3天前", created_at=date(2024, 8, 9)),
        Client(id="c5", tenant_id="t1", name="河北豪晟贸易有限公司", tax_no="91130402MAD5HU9L93", taxpayer_type="小规模纳税人", industry="批发零售", region="邯郸市·丛台区", advisor="李强", level="C", status="服务中", contact="赵豪", phone="135****7720", tags=["零申报"], completeness=52, contract_count=1, monthly_fee=800, outstanding=1600, credential_count=2, last_login="7天前", created_at=date(2024, 10, 21)),
        Client(id="c6", tenant_id="t1", name="河北平居建筑装饰装修工程有限公司", tax_no="91130402MA7BFDE57F", taxpayer_type="一般纳税人", industry="建筑装饰", region="邯郸市·成安县", advisor="赵倩", level="B", status="服务中", contact="平居", phone="138****4417", tags=["工程", "代开票"], completeness=71, contract_count=1, monthly_fee=2200, outstanding=0, credential_count=3, last_login="昨天 11:05", created_at=date(2024, 4, 7)),
        Client(id="c7", tenant_id="t1", name="河北今派教育科技有限公司", tax_no="91130405MAK53CHM5W", taxpayer_type="小规模纳税人", industry="教育培训", region="邯郸市·肥乡区", advisor="王磊", level="C", status="服务中", contact="孙老师", phone="131****9904", tags=["合同将到期"], completeness=46, contract_count=1, monthly_fee=1000, outstanding=0, credential_count=2, last_login="5天前", created_at=date(2024, 9, 12)),
        Client(id="c8", tenant_id="t1", name="邯郸扬川贸易有限公司", tax_no="91130402MAEWN4D941", taxpayer_type="小规模纳税人", industry="批发零售", region="邯郸市·邯山区", advisor="李强", level="C", status="流失预警", contact="杨川", phone="132****3186", tags=["税负异常", "流失预警"], completeness=39, contract_count=1, monthly_fee=900, outstanding=2700, credential_count=2, last_login="12天前", created_at=date(2024, 6, 15)),
    ]
    db.add_all(clients)
    db.flush()

    db.add_all([
        ClientContact(id='cc1', tenant_id='t1', client_id='c1', name='连保国', phone='13800002318', title='法定代表人', email='lian@hengjin.cn', is_default=True),
        ClientContact(id='cc2', tenant_id='t1', client_id='c1', name='王会计', phone='13900006621', title='财务负责人', email='finance@hengjin.cn', is_default=False),
        ClientContact(id='cc3', tenant_id='t1', client_id='c2', name='王伟', phone='13900008802', title='法定代表人', email='', is_default=True),
    ])
    db.add(Shareholder(id='sh1', tenant_id='t1', client_id='c1', name='连保国', shareholder_type='个人', id_type='身份证', id_no_cipher=encrypt('130434198107193932'), contribution=5000000, share_ratio=100, is_beneficiary=True))

    db.add_all([
        Lead(id='ld1', tenant_id='t1', name='邯郸新锐机械有限公司', contact='李经理', phone='13800001234', source='老客户转介绍', stage='方案报价', expected_fee=2000, owner='周航', next_follow_up=date(2026, 12, 6), note='需要代理记账 + 固定资产折旧'),
        Lead(id='ld2', tenant_id='t1', name='河北青禾食品有限公司', contact='王总', phone='13900005678', source='官网表单', stage='需求沟通', expected_fee=1500, owner='周航', next_follow_up=date(2026, 12, 7), note='关注食品行业进项抵扣'),
        Lead(id='ld3', tenant_id='t1', name='邯郸星辰电商有限公司', contact='赵女士', phone='13700009876', source='直播引流', stage='初步接触', expected_fee=1200, owner='赵倩', next_follow_up=date(2026, 12, 8), note='电商平台流水较多'),
    ])
    db.add_all([
        KnowledgeDoc(id='kb1', tenant_id=None, title='小规模纳税人增值税优惠（2026）', content='小规模纳税人月销售额10万元以下（季度30万元以下）免征增值税；适用3%征收率的应税销售收入减按1%征收。具体执行口径以主管税务机关通知为准。', source='财政部 税务总局公告 2026 年第 18 号（摘要）', tags=['增值税', '小规模', '优惠'], version='2026.12'),
        KnowledgeDoc(id='kb2', tenant_id=None, title='一般纳税人进项发票抵扣要求', content='进项发票需完成勾选/认证，且发票品目、金额与业务真实性匹配。异常发票、失控发票和用于集体福利/个人消费的进项不得抵扣。', source='增值税暂行条例及平台规则库', tags=['进项', '勾选', '认证', '风险'], version='2026.12'),
        KnowledgeDoc(id='kb3', tenant_id=None, title='2026 年 12 月征期与申报截止日', content='2026年12月增值税、附加税费、企业所得税、个人所得税、社保费等申报截止日为12月15日。建议提前3个工作日完成取数和预检。', source='国家税务总局征期日历', tags=['征期', '申报', '截止日'], version='2026.12'),
        KnowledgeDoc(id='kb4', tenant_id=None, title='税负率异常核查指引', content='增值税税负率=应纳增值税/应税销售额。若连续3个月低于同行业均值30%以上，应核查销项收入确认、进项发票品目、无票收入和库存变动。', source='平台风险规则 R-012', tags=['税负率', '风险', '发票'], version='2026.12'),
        KnowledgeDoc(id='kb5', tenant_id=None, title='数电票红冲与作废规则', content='数电票红冲需关联原蓝字发票并填写红冲原因；已抵扣或已认证的发票红冲需先确认进项转出。作废仅适用于符合税局规则的特定情形。', source='数电票开具规范（摘要）', tags=['发票', '红冲', '作废'], version='2026.12'),
        KnowledgeDoc(id='kb6', tenant_id=None, title='企业所得税汇算清缴要点', content='汇算清缴需完成纳税调整、亏损弥补、优惠事项留存备查和报表勾稽。常见调整包括业务招待费、广告费、职工福利费、罚款滞纳金等。', source='企业所得税法及实施条例（摘要）', tags=['企业所得税', '汇算清缴', '纳税调整'], version='2026.12'),
    ])
    db.add_all([
        FollowUp(id='fu1', tenant_id='t1', lead_id='ld1', target_name='邯郸新锐机械有限公司', method='拜访', content='已发送报价方案，等待客户内部确认。', owner='周航', created_at=datetime(2026, 12, 3, 10, 0, tzinfo=timezone.utc)),
        FollowUp(id='fu2', tenant_id='t1', target_name='河北恒锦科技有限公司', method='电话', content='已确认 2027 年续签，新增开票服务。', owner='张敏', created_at=datetime(2026, 12, 5, 10, 20, tzinfo=timezone.utc)),
        FollowUp(id='fu3', tenant_id='t1', target_name='邯郸扬川贸易有限公司', method='微信', content='客户对税负异常有异议，约周五面谈。', owner='李强', created_at=datetime(2026, 12, 4, 16, 40, tzinfo=timezone.utc)),
    ])

    contracts = [
        Contract(id="ct1", tenant_id="t1", no="HT-2026-0012", client_id="c1", service="代理记账 + 汇算清缴 + 开票服务", amount=36000, received=24000, status="执行中", start_date=date(2026, 1, 1), end_date=date(2026, 12, 31), owner="张敏", renew_days=26),
        Contract(id="ct2", tenant_id="t1", no="HT-2026-0027", client_id="c2", service="代理记账（小规模）", amount=14400, received=10800, status="执行中", start_date=date(2026, 3, 1), end_date=date(2027, 2, 28), owner="李强", renew_days=84),
        Contract(id="ct3", tenant_id="t1", no="HT-2026-0031", client_id="c3", service="代理记账 + 高新研发辅助账", amount=33600, received=33600, status="执行中", start_date=date(2026, 5, 1), end_date=date(2027, 4, 30), owner="张敏", renew_days=146),
        Contract(id="ct4", tenant_id="t1", no="HT-2025-0088", client_id="c7", service="代理记账 + 个税申报", amount=12000, received=10000, status="执行中", start_date=date(2025, 12, 1), end_date=date(2026, 11, 30), owner="王磊", renew_days=-5),
        Contract(id="ct5", tenant_id="t1", no="HT-2026-0051", client_id="c8", service="代理记账（小规模）", amount=10800, received=5400, status="执行中", start_date=date(2026, 6, 1), end_date=date(2027, 5, 31), owner="李强", renew_days=178),
    ]
    db.add_all(contracts)

    credentials = [
        Credential(id='cr1', tenant_id='t1', client_id='c1', biz_type='通用账户', login_mode='企业登录', identity='法定代表人', account_cipher=encrypt('130434198107193932'), secret_cipher=encrypt('Hj8#kL2@vQ9!'), status='启用'),
        Credential(id='cr2', tenant_id='t1', client_id='c1', biz_type='申报业务', login_mode='代理登录', identity='代理机构', account_cipher=encrypt('17731023188'), secret_cipher=encrypt('Agent#2026!'), status='启用'),
        Credential(id='cr3', tenant_id='t1', client_id='c1', biz_type='个税申报', login_mode='申报密码登录', identity='办税员', account_cipher=encrypt('13800002318'), secret_cipher=encrypt('Iit#2026!'), status='启用'),
        Credential(id='cr4', tenant_id='t1', client_id='c2', biz_type='通用账户', login_mode='企业登录', identity='法定代表人', account_cipher=encrypt('130402198703112214'), secret_cipher=encrypt('Wh#2026!'), status='启用'),
    ]
    db.add_all(credentials)

    upload_root = Path(__file__).resolve().parents[1] / 'uploads'
    archive_seed = [
        ('a1', 'c1', '河北恒锦科技有限公司', '证照', '营业执照（副本）.txt', '营业执照演示文件：河北恒锦科技有限公司', '长期'),
        ('a2', 'c1', '河北恒锦科技有限公司', '税务', '2026年11月增值税申报表.txt', '增值税申报表演示文件：2026-11', ''),
        ('a3', 'c2', '邯郸市伟鸿贸易有限公司', '账务', '2026年10月财务报表.txt', '财务报表演示文件：2026-10', ''),
    ]
    for doc_id, client_id, client_name, category, name, body, expiry in archive_seed:
        key = f't1/{client_id}/{doc_id}_{name}'
        target = upload_root / key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(body, encoding='utf-8')
        db.add(ArchiveDocument(id=doc_id, tenant_id='t1', client_id=client_id, client_name=client_name, category=category, name=name, object_key=key, size_bytes=len(body.encode('utf-8')), expiry=expiry, uploader='张敏', current_version=1))
        db.add(ArchiveVersion(id=f'{doc_id}-v1', tenant_id='t1', document_id=doc_id, version=1, object_key=key, size_bytes=len(body.encode('utf-8')), uploader='张敏', note='初始版本'))

    receivables = [
        Receivable(id="r1", tenant_id="t1", client_id="c1", period="2026-11", item="代理记账服务费", amount=3000, received=3000, status="已收款", due_date=date(2026, 11, 10), owner="张敏"),
        Receivable(id="r2", tenant_id="t1", client_id="c2", period="2026-11", item="代理记账服务费", amount=1200, received=0, status="已逾期", due_date=date(2026, 11, 10), owner="李强"),
        Receivable(id="r3", tenant_id="t1", client_id="c4", period="2026-10", item="代理记账服务费", amount=1500, received=0, status="已逾期", due_date=date(2026, 10, 10), owner="王磊"),
        Receivable(id="r4", tenant_id="t1", client_id="c5", period="2026-11", item="代理记账服务费", amount=800, received=400, status="部分收款", due_date=date(2026, 11, 10), owner="李强"),
        Receivable(id="r5", tenant_id="t1", client_id="c8", period="2026-09", item="代理记账服务费", amount=900, received=0, status="已逾期", due_date=date(2026, 9, 10), owner="李强"),
        Receivable(id="r6", tenant_id="t1", client_id="c6", period="2026-12", item="代理记账服务费", amount=800, received=0, status="待收款", due_date=date(2026, 12, 10), owner="赵倩"),
    ]
    db.add_all(receivables)
    db.add(Receipt(id="rc1", tenant_id="t1", receivable_id="r1", amount=3000, channel="微信支付", paid_at=datetime(2026, 11, 8, 10, 20, tzinfo=timezone.utc), remark="11月服务费"))

    invoices = [
        Invoice(id="i1", tenant_id="t1", client_id="c1", no="26372000000128465123", direction="销项", type="数电专票", amount=125000, tax=16250, status="已开具", date=date(2026, 12, 2), owner="张敏"),
        Invoice(id="i2", tenant_id="t1", client_id="c3", no="26372000000128465188", direction="销项", type="数电普票", amount=86000, tax=11180, status="待审批", date=date(2026, 12, 4), owner="张敏"),
        Invoice(id="i3", tenant_id="t1", client_id="c6", no="26372000000128465201", direction="销项", type="数电专票", amount=320000, tax=41600, status="已开具", date=date(2026, 12, 3), owner="赵倩"),
        Invoice(id="i4", tenant_id="t1", client_id="c1", no="26112000000098231004", direction="进项", type="增值税专票", amount=48000, tax=6240, status="已认证", date=date(2026, 11, 26), owner="张敏"),
        Invoice(id="i5", tenant_id="t1", client_id="c8", no="26372000000128465312", direction="销项", type="数电普票", amount=98000, tax=2940, status="异常", date=date(2026, 11, 30), owner="李强"),
    ]
    db.add_all(invoices)

    account_sets = [
        AccountSet(id="as1", tenant_id="t1", client_id="c1", client_name="河北恒锦科技有限公司", period="2026-11", status="进行中", voucher_count=9, accountant="张敏"),
        AccountSet(id="as2", tenant_id="t1", client_id="c2", client_name="邯郸市伟鸿贸易有限公司", period="2026-11", status="未开始", voucher_count=0, accountant="李强"),
        AccountSet(id="as3", tenant_id="t1", client_id="c3", client_name="邯郸松旗科技有限公司", period="2026-11", status="已结账", voucher_count=18, accountant="张敏", last_close="2026-12-01 10:22"),
        AccountSet(id="as4", tenant_id="t1", client_id="c6", client_name="河北平居建筑装饰装修工程有限公司", period="2026-11", status="进行中", voucher_count=12, accountant="赵倩"),
    ]
    db.add_all(account_sets)
    db.flush()

    def add_voucher(vid, no, voucher_date, summary, status, amount, creator, reviewer, lines):
        voucher = Voucher(id=vid, tenant_id="t1", account_set_id="as1", no=no, date=voucher_date, summary=summary, status=status, amount=amount, creator=creator, reviewer=reviewer)
        db.add(voucher)
        db.flush()
        for account, line_summary, debit, credit in lines:
            db.add(VoucherLine(voucher_id=voucher.id, account=account, summary=line_summary, debit=debit, credit=credit))

    add_voucher("v1", "记-0012", date(2026, 11, 30), "计提11月工资", "已过账", 120000, "张敏", "王磊", [("6602 管理费用-工资", "计提工资", 120000, 0), ("2211 应付职工薪酬", "计提工资", 0, 120000)])
    add_voucher("v2", "记-0013", date(2026, 11, 30), "确认11月销售收入", "已过账", 141250, "张敏", "王磊", [("1122 应收账款", "销售收入", 141250, 0), ("6001 主营业务收入", "销售收入", 0, 125000), ("2221 应交税费-销项税额", "销售收入", 0, 16250)])
    add_voucher("v3", "记-0014", date(2026, 11, 30), "支付办公室租金", "待审核", 18000, "赵倩", "", [("6601 管理费用-租赁费", "办公室租金", 18000, 0), ("1002 银行存款", "办公室租金", 0, 18000)])
    add_voucher("v4", "记-0015", date(2026, 11, 28), "采购原材料入库", "已审核", 54240, "张敏", "", [("1403 原材料", "采购原材料", 48000, 0), ("2221 应交税费-进项税额", "采购原材料", 6240, 0), ("1122 应收账款", "采购原材料", 0, 54240)])
    add_voucher("v5", "记-0016", date(2026, 11, 26), "计提固定资产折旧", "草稿", 8600, "张敏", "", [("6602 管理费用-折旧费", "计提折旧", 8600, 0), ("1602 累计折旧", "计提折旧", 0, 8600)])

    db.add_all([
        FixedAsset(id='fa1', tenant_id='t1', client_id='c1', client_name='河北恒锦科技有限公司', category='电子设备', name='研发用服务器', original_value=186000, salvage_rate=0.05, useful_months=36, start_date=date(2024, 6, 1), accumulated_dep=37200, monthly_dep=4908.33),
        FixedAsset(id='fa2', tenant_id='t1', client_id='c1', client_name='河北恒锦科技有限公司', category='运输设备', name='商务车', original_value=268000, salvage_rate=0.05, useful_months=48, start_date=date(2023, 9, 1), accumulated_dep=89333, monthly_dep=5304.17),
        FixedAsset(id='fa3', tenant_id='t1', client_id='c1', client_name='河北恒锦科技有限公司', category='办公家具', name='办公桌椅', original_value=56000, salvage_rate=0.05, useful_months=60, start_date=date(2025, 1, 1), accumulated_dep=14000, monthly_dep=886.67),
        FixedAsset(id='fa4', tenant_id='t1', client_id='c1', client_name='河北恒锦科技有限公司', category='机器设备', name='数控切割机', original_value=480000, salvage_rate=0.05, useful_months=120, start_date=date(2022, 11, 1), accumulated_dep=240000, monthly_dep=3800.00),
    ])

    payroll = PayrollRun(id='pay1', tenant_id='t1', client_id='c1', client_name='河北恒锦科技有限公司', period='2026-11', status='待审核', gross_total=67500, social_total=9450, tax_total=5270, net_total=52780)
    db.add(payroll)
    db.flush()
    for name, department, gross, social, housing, tax, net in [
        ('连保国', '管理层', 28000, 2240, 1680, 3860, 20220),
        ('王会计', '财务部', 12000, 960, 720, 290, 10030),
        ('李研发', '研发部', 18000, 1440, 1080, 1120, 14360),
        ('赵销售', '销售部', 9500, 760, 570, 0, 8170),
    ]:
        db.add(PayrollItem(payroll_run_id=payroll.id, name=name, department=department, gross=gross, social=social, housing_fund=housing, tax=tax, net=net))

    filings = [
        FilingTask(id="f1", tenant_id="t1", client_id="c1", client_name="河北恒锦科技有限公司", period="2026-11", tax_types=["增值税及附加", "企业所得税"], status="未申报", due_date=date(2026, 12, 15), assignee="张敏", amount=16250, progress=20),
        FilingTask(id="f2", tenant_id="t1", client_id="c2", client_name="邯郸市伟鸿贸易有限公司", period="2026-11", tax_types=["增值税及附加"], status="待确认", due_date=date(2026, 12, 15), assignee="李强", amount=1638, progress=65),
        FilingTask(id="f3", tenant_id="t1", client_id="c3", client_name="邯郸松旗科技有限公司", period="2026-11", tax_types=["增值税及附加", "个税"], status="已申报", due_date=date(2026, 12, 15), assignee="张敏", amount=11180, progress=100, receipt_no="MOCK-20261203-0007"),
        FilingTask(id="f4", tenant_id="t1", client_id="c4", client_name="河北锦荣志远物流有限公司", period="2026-11", tax_types=["增值税及附加", "社保费"], status="申报中", due_date=date(2026, 12, 15), assignee="王磊", amount=4200, progress=40),
        FilingTask(id="f5", tenant_id="t1", client_id="c6", client_name="河北平居建筑装饰装修工程有限公司", period="2026-11", tax_types=["增值税及附加", "企业所得税"], status="未申报", due_date=date(2026, 12, 15), assignee="赵倩", amount=41600, progress=10),
        FilingTask(id="f6", tenant_id="t1", client_id="c7", client_name="河北今派教育科技有限公司", period="2026-11", tax_types=["增值税及附加", "个税"], status="申报失败", due_date=date(2026, 12, 15), assignee="王磊", amount=1000, progress=30),
        FilingTask(id="f7", tenant_id="t1", client_id="c8", client_name="邯郸扬川贸易有限公司", period="2026-11", tax_types=["增值税及附加"], status="未申报", due_date=date(2026, 12, 15), assignee="李强", amount=2940, progress=5),
    ]
    db.add_all(filings)

    risks = [
        RiskEvent(id="rk1", tenant_id="t1", client_id="c8", client_name="邯郸扬川贸易有限公司", type="发票税负率异常", level="高", status="待处理", description="近3个月增值税税负率 0.8%，低于同行业均值 2.4%，存在进项异常或收入未确认风险。", created_at=datetime(2026, 12, 4, 9, 12, tzinfo=timezone.utc), owner="李强"),
        RiskEvent(id="rk2", tenant_id="t1", client_id="c4", client_name="河北锦荣志远物流有限公司", type="服务费连续欠费", level="高", status="处理中", description="已连续2期未收款，累计欠费 3,000 元，合同将于 26 天后到期。", created_at=datetime(2026, 12, 3, 16, 40, tzinfo=timezone.utc), owner="王磊"),
        RiskEvent(id="rk3", tenant_id="t1", client_id="c5", client_name="河北豪晟贸易有限公司", type="连续零申报", level="中", status="待处理", description="连续3期增值税零申报，且无社保缴纳记录，建议核实经营状态。", created_at=datetime(2026, 12, 3, 10, 5, tzinfo=timezone.utc), owner="李强"),
        RiskEvent(id="rk4", tenant_id="t1", client_id="c7", client_name="河北今派教育科技有限公司", type="合同即将到期", level="中", status="待处理", description="合同已过期5天，续签流程尚未发起，存在服务中断风险。", created_at=datetime(2026, 12, 2, 14, 22, tzinfo=timezone.utc), owner="王磊"),
        RiskEvent(id="rk5", tenant_id="t1", client_id="c1", client_name="河北恒锦科技有限公司", type="税局登录凭证将过期", level="低", status="待处理", description="通用账户密码已使用 92 天，建议在 7 天内更新并重新验证。", created_at=datetime(2026, 12, 1, 8, 30, tzinfo=timezone.utc), owner="张敏"),
    ]
    db.add_all(risks)

    plans = [
        Plan(id="p1", name="基础版", price=299, annual_price=2990, client_quota=50, staff_quota=5, features=["客户与合同管理", "发票开具 200 份/月", "基础记账与报表", "云档案 20GB", "标准客服支持"]),
        Plan(id="p2", name="专业版", price=699, annual_price=6990, client_quota=200, staff_quota=20, features=["基础版全部功能", "批量报税与智能预检", "固定资产与工资社保", "云风控规则 20 条", "AI 助手 500 次/月"], popular=True),
        Plan(id="p3", name="旗舰版", price=1599, annual_price=15990, client_quota=1000, staff_quota=100, features=["专业版全部功能", "多省税务规则插件", "AI Agent 全量工具", "开放 API 与 Webhook", "专属客户成功经理"]),
        Plan(id="p4", name="企业版", price=0, annual_price=0, client_quota=99999, staff_quota=99999, features=["独立数据库/私有化部署", "SSO 与审计增强", "定制税务插件", "专属 SLA 与驻场支持", "安全合规评估"]),
    ]
    db.add_all(plans)
    db.flush()
    db.add_all([
        Subscription(id="sub1", tenant_id="t1", plan_id="p2", status="正常", cycle="month", started_at=datetime(2026, 12, 1, tzinfo=timezone.utc), expires_at=datetime(2027, 3, 31, tzinfo=timezone.utc)),
        Subscription(id="sub2", tenant_id="t2", plan_id="p3", status="正常", cycle="month", started_at=datetime(2026, 11, 1, tzinfo=timezone.utc), expires_at=datetime(2027, 1, 31, tzinfo=timezone.utc)),
        Subscription(id="sub3", tenant_id="t3", plan_id="p2", status="试用中", cycle="month", started_at=datetime(2026, 11, 19, tzinfo=timezone.utc), expires_at=datetime(2026, 12, 19, tzinfo=timezone.utc)),
        Subscription(id="sub4", tenant_id="t4", plan_id="p1", status="欠费", cycle="month", started_at=datetime(2026, 10, 1, tzinfo=timezone.utc), expires_at=datetime(2026, 11, 30, tzinfo=timezone.utc)),
    ])
    db.add_all([
        Bill(id="b1", tenant_id="t1", no="BILL-2026-12-001", period="2026-12", amount=699, status="待支付", channel="微信支付", due_date=date(2026, 12, 10)),
        Bill(id="b2", tenant_id="t1", no="BILL-2026-11-018", period="2026-11", amount=699, status="已支付", channel="支付宝", due_date=date(2026, 11, 10)),
        Bill(id="b3", tenant_id="t1", no="BILL-2026-10-009", period="2026-10", amount=699, status="已支付", channel="微信支付", due_date=date(2026, 10, 10)),
    ])
    db.commit()
