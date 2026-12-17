import datetime as dt, openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
D=dt.date
TYPES='KGB In-Store, KGB Off-Site, Color Bar Party, Private Shopping, Off-Site Pop-Up, Community Partnership, Second Sunday, Corporate'
# (header, required, format note, example1, example2, list-for-dropdown)
TABS={
'Leads':[
 ('First name',True,'Person\'s first name. (Or use one "Name" column for an organization.)','Kara','Mia',None),
 ('Last name',False,'','Lane','Ford',None),
 ('Email',False,'','kara@example.com','mia@example.com',None),
 ('Phone',False,'','843-555-0111','843-555-0112',None),
 ('Source',False,'One of the dropdown values','In-store raffle','Referral','In-store raffle,Customer conversation,QR code / inquiry form,Outreach,Inbound inquiry,Bridal / wedding partner,Sorority outreach,Previous customer,Previous partner,Referral,Community event,Other'),
 ('Batch / campaign',False,'Groups leads, e.g. a raffle round','Dec raffle winners','Dec raffle winners',None),
 ('Interested in',False,'Event type(s), comma-separated: '+TYPES,'Color Bar Party','Color Bar Party',None),
 ('Occasion',False,'','Bachelorette','Birthday',None),
 ('Desired date',False,'Date','2027-01-15','',None),
 ('Estimated guests',False,'Whole number',8,6,None),
 ('Status',False,'Blank = New','New','Awaiting response','New,Contacted,Awaiting response,Follow-up needed,In discussion,Booked,Not interested,Lost'),
 ('Last contacted',False,'Date','','2026-12-15',None),
 ('Next follow-up',False,'Date','','2026-12-20',None),
 ('Notes',False,'','Won Dec raffle','',None)],
'Partners':[
 ('Organization name',True,'Each name once; names already in Partners are skipped','Charleston Animal Society','Mahjong Club Charleston',None),
 ('Type',False,'','Nonprofit','Community group','Nonprofit,Local business,School,Sorority / Greek life,Bridal / wedding,Community group,Vendor,Corporate,Individual / host,Other'),
 ('Contact name',False,'','Ann Smith','Bo Lee',None),
 ('Contact title',False,'','Events Director','Organizer',None),
 ('Email',False,'','ann@example.org','bo@example.com',None),
 ('Phone',False,'','843-555-0100','',None),
 ('Website',False,'','https://example.org','',None),
 ('Potential event types',False,'Comma-separated: '+TYPES,'KGB In-Store, Second Sunday','Community Partnership',None),
 ('EIN',False,'','12-3456789','',None),
 ('Mailing address',False,'','123 Main St, Charleston SC','',None),
 ('Check payable to',False,'','Charleston Animal Society','',None),
 ('Relationship',False,'Blank = Prospect','Past partner','Prospect','Prospect,Active partner,Past partner,Do not pursue'),
 ('Last contacted',False,'Date','2026-10-01','',None),
 ('Next follow-up',False,'Date','','2027-01-10',None),
 ('Notes',False,'','Great 2026 turnout','',None)],
'Events':[
 ('Event name',True,'','Spring Giveback: Animal Society','Holiday Pop-Up at Boutique',None),
 ('Event type(s)',False,'Comma-separated: '+TYPES,'KGB In-Store','Off-Site Pop-Up, KGB Off-Site',None),
 ('Status',False,'Blank = Confirmed. Past events: Fully completed','Fully completed','Confirmed','Idea,Outreach needed,Outreach sent,Awaiting response,In discussion,Tentative,Confirmed,In planning,Ready for event,Event completed,Results pending,Recap pending,Fully completed,On hold,Cancelled'),
 ('Date',False,'Date. Future dates get a checklist','2026-04-02','2027-03-06',None),
 ('Start time',False,'6pm or 18:00','5:30 PM','6pm',None),
 ('End time',False,'','7:30 PM','9pm',None),
 ('Partner / organization',False,'Exact name from Partners (import Partners first)','Charleston Animal Society','',None),
 ('Host / contact',False,'','Ann Smith','',None),
 ('In-store / off-site',False,'','In-store','Off-site','In-store,Off-site'),
 ('Venue',False,'Off-site only','','The Boutique',None),
 ('Giveback code',False,'','KGB-ANIMAL','',None),
 ('Giveback %',False,'Blank = 20% on giveback events',20,'',None),
 ('Sales goal',False,'Number ($ ok)',1500,1200,None),
 ('RSVPs',False,'Whole number',50,'',None),
 ('Actual attendance',False,'Whole number',40,'',None),
 ('In-store sales',False,'Number',2400,'',None),
 ('Online sales',False,'Number',600,'',None),
 ('Transactions',False,'Whole number',25,'',None),
 ('Units',False,'Whole number',40,'',None),
 ('Expenses',False,'Number',85,'',None),
 ('Worth repeating?',False,'','Yes','','Yes,Maybe,No'),
 ('Notes',False,'','','',None)],
'Donations':[
 ('Organization',True,'','Lowcountry Food Bank','Ashley Hall PTA',None),
 ('Contact name',False,'','Jo Park','',None),
 ('Email',False,'','jo@example.org','',None),
 ('Submittable #',False,'','S-10423','S-10431',None),
 ('Date submitted',False,'Date','2026-12-01','2026-12-05',None),
 ('Fundraiser name',False,'','Winter Gala','Spring Auction',None),
 ('Fundraiser date',False,'Date','2027-02-10','2027-04-01',None),
 ('EIN',False,'','12-3456789','',None),
 ('Status',False,'Blank = New','Approved','New','New,Reviewing,Approved,Ready,Fulfilled,Declined'),
 ('Donation deadline',False,'Date','2027-01-20','2027-03-01',None),
 ('Selected jewelry',False,'','Elisa pendant','',None),
 ('SKU',False,'','4217711','',None),
 ('Retail value',False,'Number',80,'',None),
 ('Pickup or shipping',False,'','Pickup','','Pickup,Shipping'),
 ('Fulfilled',False,'Date','','',None),
 ('Notes',False,'','','',None)],
'Tasks':[
 ('Task',True,'','Order spring signage','Call Mahjong Club',None),
 ('Due date',False,'Date','2027-01-08','2027-01-05',None),
 ('Priority',False,'Blank = Medium','High','Medium','High,Medium,Low'),
 ('Assigned to',False,'','Me','',None),
 ('Event',False,'Exact event name; blank = standalone task','Spring Giveback: Animal Society','',None),
 ('Done?',False,'Yes = done','','',None),
 ('Notes',False,'','','',None)],
}
wb=openpyxl.Workbook(); ins=wb.active; ins.title='How to use'
G=PatternFill('solid',fgColor='D9F5E6'); H=PatternFill('solid',fgColor='EEEEEE'); B=Font(bold=True)
lines=['How to import into the Events & Partnerships app','',
'1. Pick the tab that matches where the data goes (Leads, Partners, Events, Donations, Tasks).',
'2. Delete the two grey example rows, then paste or type your rows underneath the headings. One row = one record.',
'3. Keep the headings in row 1. You can delete columns you don\'t use; green headings are required.',
'4. Save that tab on its own (File → Save As → .xlsx or CSV). If the file has several tabs, the importer lets you pick one.',
'5. In the app, open the matching page → Import Excel → choose the file → check the column matches and the preview → Import.','',
'Order matters: import Partners before Events, and Events before Tasks, so names can be linked.','',
'Formats that work:',
'• Dates: real Excel dates, 3/14/2027, 2027-03-14 or Mar 14 2027.',
'• Times: 6pm, 6:30 PM or 18:00.',
'• Money and percents: 1200, $1,200.00 or 20%.',
'• Event types: comma-separated, e.g. "KGB In-Store, Off-Site Pop-Up". Short forms like KGB, pop-up, color bar also work.',
'• Dropdown columns: pick from the list; other spellings are matched when close, otherwise left blank.','',
'Column reference:']
for l in lines: ins.append([l])
ins['A1'].font=Font(bold=True,size=14)
ins.append(['Tab','Column','Required','Format / allowed values'])
for c in ins[ins.max_row]: c.font=B; c.fill=H
for tab,cols in TABS.items():
    for h,req,note,e1,e2,opts in cols:
        ins.append([tab,h,'Yes' if req else '',(note+('' if not opts else (': ' if note else '')+opts.replace(',',', '))) or 'Any text'])
ins.column_dimensions['A'].width=12; ins.column_dimensions['B'].width=24; ins.column_dimensions['C'].width=10; ins.column_dimensions['D'].width=110
for tab,cols in TABS.items():
    ws=wb.create_sheet(tab)
    ws.append([c[0] for c in cols])
    for ex in (3,4):
        row=[]
        for c in cols:
            v=c[ex]
            if isinstance(v,str) and len(v)==10 and v[4]=='-' and v[7]=='-': v=D(*map(int,v.split('-')))
            row.append(v)
        ws.append(row)
    for i,c in enumerate(cols,1):
        cell=ws.cell(1,i); cell.font=B; cell.fill=G if c[1] else H
        cell.alignment=Alignment(wrap_text=True)
        ws.column_dimensions[cell.column_letter].width=max(14,len(c[0])+4)
        for r in (2,3):
            ws.cell(r,i).font=Font(color='888888',italic=True)
            if isinstance(ws.cell(r,i).value,D): ws.cell(r,i).number_format='m/d/yyyy'
        if c[5]:
            dv=DataValidation(type='list',formula1='"'+c[5]+'"',allow_blank=True,showErrorMessage=False); ws.add_data_validation(dv); dv.add(f'{cell.column_letter}2:{cell.column_letter}1000')
        if 'Date' in c[2] or c[0] in ('Desired date','Due date','Fulfilled'):
            for r in range(4,1001): ws.cell(r,i).number_format='m/d/yyyy'
    ws.freeze_panes='A2'
wb.save('/mnt/project-files/events-crm/import-templates.xlsx')
for tab in TABS:
    w=openpyxl.Workbook(); s=w.active; s.title=tab
    src=wb[tab]
    for row in src.iter_rows(values_only=True): s.append(list(row))
print('ok')
