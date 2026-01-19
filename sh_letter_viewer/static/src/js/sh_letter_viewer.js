odoo.define('sh_letter_viewer.Letter_Viewer', function (require) {
    "use strict";

    const AbstractAction = require('web.AbstractAction');
    const core = require('web.core');
    var QWeb = core.qweb;
    var session = require('web.session');
    var field_utils = require('web.field_utils');
    var time = require('web.time');
    const Dialog = require('web.Dialog');

    const ShLetterViewer = AbstractAction.extend({
        template: 'sh_letter_viewer.Template',  // optional, if you use QWeb
        events: {
            'click #hide-client': '_hideClientInfo',
            'click #show-client': '_showClientInfo',
            'click #hide-letter': '_hideLetterInfo',
            'click #show-letter': '_showLetterInfo',
            'click #hide-company': '_hideCompanyInfo',
            'click #show-company': '_showCompanyInfo',
            'change select[name="lang"]': '_onchangeLang',
            'click .back': '_onBackPage',
            'click .send': '_onSendApprove',
            'click .edit': '_onEditPage',
            'click .save': '_onSavePage',
            'click .approve': '_onApproveLetter',
            'click .cancel': '_onCancelLetter',
            'click .preview': '_onPreviewPage',
            'click .print': '_onPrintPage',
            'click .upload': '_onUploadFile',
            'change .upload_file': '_onFileChange',
            'click .bold': '_onBold',
            'click .italic': '_onItalic',
            'click .underline': '_onUnderline',
            'click .justify-left': '_onAlignLeft',
            'click .justify-center': '_onAlignCenter',
            'click .justify-right': '_onAlignRight',
            'click .dtl': '_textToLeft',
            'click .dtr': '_textToRight',
            'click .number-list': '_numberListDown',
            'click .number-item-1': '_numberDefault',
            'click .number-item-2': '_numberLowerAlpha',
            'click .number-item-3': '_numberLowerGreek',
            'click .number-item-4': '_numberLowerRoman',
            'click .number-item-5': '_numberUpperAlpha',
            'click .number-item-6': '_numberUpperRoman',
            'click .bullet-list': '_bulletListDown',
            'click .disc': '_insertDiscList',
            'click .circle': '_insertCircleList',
            'click .square': '_insertSquareList',
            'click .insert-table': '_insertTable',
            'click .multi-select': '_multiSelect',
            'click .sender': '_onSendIds',
            'click .tag': '_onRemoveTags',
            'click .add-attachment': '_browseFile',
            'click .o_add': '_addAttachment',
            'click .o_cancel': '_skipAction',
            'click .trash': '_onRemoveAttachment',
            'click #viewPayment': '_viewPayment',
            'click #selectPayment': '_selectPayment',
            'click #viewHandover': '_viewHandover',
            'click #selectHandover': '_selectHandover',
            'click #viewProject': '_viewProject',
            'click #selectProject': '_selectProject',
            'input .letter-input': '_onInputChange',
            'input input[name="work_order"]': '_onInputWorkOrder',
            'click .work-order-group': '_onListWorkOrder',
            'click .w-order': '_selectWOrder',
            'input input[name="agreement"]': '_onInputAgreement',
            'click .agg-group': '_onListAgreement',
            'click .agreement': '_selectAgreement',
            'input input[name="company"]': '_onInputCompany',
            'click .company-group': '_onListCompany',
            'click .company': '_selectCompany',
            'click .client-btn': '_chooseClient',
        },
        init: function (parent, action) {
            this._super(parent, action);
            this.templateID = action.context.id || action.params.active_id;
            this.partner_id = action.context.partner_id;
            if (this.templateID === undefined) {
                return;
            }
            this.record = false;
            this.partner = null;
            this.partner_name = '';
            this.image_uri = '/sh_letter_viewer/static/description/avatar_grey.png';
            this.employee = null;
            this.companies = null;
            this.agreements = null;
            this.w_orders = null;
            this.send_ids = null;
            this.attachment_types = null;
            this.user = null;
            this.is_EN = true;
            this.letter_code = 'RCC';
            this.MAX_HEIGHT = 1025;
            this.lastHtml = '';

            this.action = action;
            this.attachments = {};
            this.new_attachments = {};
        },
        willStart: function() {
            var self = this;
            if(self.templateID === undefined) {
                return this._super.apply(this, arguments);
            }
            return Promise.all([this._super(), this._fetch_data()]);
        },
         _getPreviousAction: function () {
            const am = this.getParent();
            if (am && am._action_stack && am._action_stack.length > 1) {
                return am._action_stack[am._action_stack.length - 2];
            }
            return null;
        },
        _fetch_data: async function(){
            var self = this;
            const record = await this._rpc({
                    model: 'sh.letter',
                    method: 'read',
                    args: [[self.templateID]],
                });
            self.record = record[0];
            // format date
            self.record.date = self.formatDateToInput(self.record.date);

            if (self.partner_id === undefined) self.partner_id = self.record.sh_partner_id[0]; // to prevent reload
            if (self.partner_id){
                 const partner = await this._rpc({
                    model: 'res.partner',
                    method: 'read',
                    args: [[self.partner_id]],
                });
                self.partner = partner[0];
                self.partner_name = self.partner.name
                const unique = self.partner.__last_update;
                self.image_uri = self._getImageUrl('res.partner', self.partner_id, 'image_1920', unique);
            }
            // fetch employee
            if (self.record.employee_id){
                const employee_id = self.record.employee_id[0];
                const fields = ['id', 'name', 'user_id']
                const employee = await this._rpc({
                    model: 'hr.employee',
                    method: 'read',
                    args: [[employee_id], fields],
                });
                self.employee = employee[0];
                if(self.employee.user_id){
                    const user = await this._rpc({
                        model: 'res.users',
                        method: 'read',
                        args: [[self.employee.user_id[0]]],
                    });
                    self.user = user[0];
                }
            }

            const selection_fields = ['id', 'name'];
            //fetch operation unit
            const companies = await this._rpc({
                    model: 'operating.unit',
                    method: 'search_read',
                    domain: [],   // [] = all records
                    fields: ['id', 'name', 'code'],
                });
            self.companies = companies;
            if(self.record.operating_unit_id){
                const operating_unit_id = self.companies.filter(o=> o.id === self.record.operating_unit_id[0])[0]
                self.letter_code = operating_unit_id.code

            }

            // agreement
            const agreements = await this._rpc({
                    model: 'agreement',
                    method: 'search_read',
                    domain: [],   // [] = all records
                    fields: ['id', 'name', 'operating_unit_id', 'operating_unit_id'],
                });
            self.agreements = agreements;

            // work orders
            const w_orders = await this._rpc({
                    model: 'project.project',
                    method: 'search_read',
                    domain: [],   // [] = all records
                    fields: ['id', 'name', 'agreement_id', 'wo_ref_no', 'partner_id'],
                });
            self.w_orders = w_orders;

            // sends
            const send_ids = await this._rpc({
                    model: 'send.cc',
                    method: 'search_read',
                    domain: [],   // [] = all records
                    fields: selection_fields,
                });
            self.send_ids = send_ids;

            // attachment types
            const attachment_types = await this._rpc({
                    model: 'attachment.type',
                    method: 'search_read',
                    domain: [],   // [] = all records
                    fields: selection_fields,
                });
            self.attachment_types = attachment_types;

            // attachments
            const attachments = await this._rpc({
                    model: 'ir.attachment',
                    method: 'read',
                    args: [self.record.support_attachments, ['id', 'name', 'x_attachment_ids_type']],
                });
            self.attachments = attachments;


        },
        start: function () {
            console.log("🚀 ShLetterViewer started");
            const self = this;
//            this.$('[data-toggle="tooltip"]').tooltip({
//                container: this.el,
//                placement: 'left',
//                trigger: 'hover',
//            });
            self._render_template();
            return this._super.apply(this, arguments).then(() => {
                this.$('[data-toggle="tooltip"]').tooltip({
                    container: this.el,
                    boundary: 'window',
                });
            });
        },
        _initDatepickers: function(){
            const self = this;
            self.$('input.my-date').datepicker({
                autoclose: true,
                orientation: 'bottom',
                dateFormat: 'mm/dd/yy',  // display format dd/mm/yyyy
                todayHighlight: true,
                calendarWeeks: true,    // <-- show week number column
                weekStart: 1
            });
        },
        _hideApprovalBtn: function(){
            var self = this;
            const senderBtn = self.$('div[id="sendLetter"]')
            const approvedBtn = self.$('div[id="approveLetter"]');
            const rejectBtn = self.$('div[id="cancelLetter"]');

            // hide insert box for manager
            if(self.record.is_manager){
                this.$el.find('.insert-box').addClass('d-none');
            }

            if(self.record.state !== "draft") {
                senderBtn.addClass('d-none');
                const editBtn = self.$('div[id="editContent"]');
                if(self.record.allow_to_approve){
                    if(self.record.state !== "sent"){
                        editBtn.addClass('d-none');
                    }
                }else{
                    editBtn.addClass('d-none');
                }
            }
            if(self.record.allow_to_approve){
                if(approvedBtn.hasClass('d-none')) approvedBtn.removeClass('d-none');
                if(rejectBtn.hasClass('d-none')) rejectBtn.removeClass('d-none')
            }else{
                approvedBtn.addClass('d-none');
                rejectBtn.addClass('d-none');
            }
        },
        _render_template: async function(){
            var self = this;
            // render iframe
            await self._init_render_iframe();
            // date picker()
            self._initDatepickers();
            self.$('select[name="lang"]').val(self.record.lang);
            // hide buttons
            self._hideApprovalBtn();
            // set senders
            if(self.record.send_cc_ids)
                self.record.send_cc_ids.forEach(_id=>{
                    let record = self.send_ids.filter(o => o.id === _id);
                    if (record)
                        self._onAttachSender(`sender_${record[0].id}`, record[0].name);
                })
            // set attachment
            if(self.record.support_attachments){
                 self.record.support_attachments.forEach(_id=>{
                    let record = self.attachments.filter(o => o.id === _id);
                    if (record)
                        self._attachDiv(record[0].id, record[0].name, false);
                });
            }
            // onclick lang
            if (self.record.lang === 'arabic'){
                self.$('input[name="lang"]').click();
                self.is_EN = false;
            }
            // edit option
            if (!self.record.is_edited) self._onEditPage();
        },
        _init_render_iframe: async function(){
            var self = this;
            if (!self.record) await self._fetch_data();
            const raw_html = self.record.raw_html;
            let textarea = this.$('#my_textarea')[0];
            let container = this.$('#container')[0];

            let iframe = document.createElement("iframe");
            iframe.classList.add('iframe');
            container.appendChild(iframe);
            const paragraph = this.stringToNode(`<p><br></p>`);

            const resizeIframe = () => {
                if (!iframe.contentDocument) return;
                const doc = iframe.contentDocument;
                var scrollHeight = 0;
                doc.body.childNodes.forEach(node =>{
                    scrollHeight += node.scrollHeight + 3;
                })
                iframe.style.height = scrollHeight + "px";
            };

            const getActiveNode = () => {
                if (!iframe.contentDocument) return;
                const doc = iframe.contentDocument;
                const editor = doc.body;
                const sel = doc.getSelection();
                if (!sel.rangeCount) {
                    return null;
                }
                const node = sel.anchorNode; // where selection/cursor starts

                // If it's a text node, go up to its parent element
                let activeNode = (node.nodeType === 3 ? node.parentNode : node);
                if (activeNode.tagName === "DIV" && activeNode.classList.contains("main-div"))  {  // 1 = element node
                    activeNode = activeNode.lastChild;
                }
                if (activeNode && (activeNode.tagName === 'UL' || activeNode.tagName === 'OL')) activeNode = activeNode.lastChild;

                // Ensure it belongs to editor
                if (editor.contains(activeNode)) {
                    return activeNode;
                }
                return null;
            };
            const onEditInput = (e) =>{
                var self = this;
                const activeNode = getActiveNode();
                if(!activeNode) return Dialog.alert(self, 'Js is not loaded. Please refresh browser!', {
                            title: 'Warning',
                        });
                if(activeNode.tagName === 'DIV') return;
                // remove span when merge two p tag by backspace or delete
                if(activeNode.tagName === 'SPAN' && activeNode.parentNode.tagName === 'P') self.removeActiveSpan(activeNode.parentNode);
                if(activeNode.tagName === 'P' && activeNode.childNodes.length > 1) self.removeActiveSpan(activeNode);
                let currentContent = activeNode ? activeNode.parentNode : activeNode;
                self._onEditInput(currentContent);
            };
            const attachKeyDown = (e)=>{
                const doc = iframe.contentDocument;
                if (e.key === "Enter") {
//                    e.preventDefault();
                    // insert <p> instead of <div>
                    const activeNode = getActiveNode();
//                    doc.execCommand("insertParagraph");

                    //focus node
                    let sel = doc.getSelection();
                    let node = sel.anchorNode;
                    if (activeNode && activeNode.tagName === "DIV") {
                        const paragraph = this.stringToNode(`<p><br/></p>`);
                        activeNode.parentNode.replaceChild(paragraph, activeNode);

                        // move cursor inside <p>
                        let range = doc.createRange();
                        if (paragraph.nodeType === Node.TEXT_NODE) {
                            range.setStart(paragraph, paragraph.length);
                        } else {
                            range.selectNodeContents(paragraph);
                            range.collapse(false); // collapse to end
                        }
                        const sel = doc.getSelection();
                        sel.removeAllRanges();
                        sel.addRange(range);
                    }
                }

                //backspace or delete
                if (e.key === "Backspace" || e.key === 'Delete' || e.keyCode === 8) {
                    var self = this;
                    const iframe = document.querySelector('iframe');
                    if(!iframe) return;
                    const doc = iframe.contentDocument;
                    var activeNode = getActiveNode();
                    while(activeNode.nodeType !== 1){
                        activeNode = activeNode.parentNode;
                    }
                    const parent = activeNode.parentNode;
//                    console.log('active nodes', activeNode, 'parent', parent)
                    const inner = activeNode.innerHTML
                              .replace(/&nbsp;|\s|<br\s*\/?>/gi, '')
                              .trim();
                    if (inner === '' && activeNode.tagName === 'TD') {
                        e.preventDefault();
                        return;
                    }
                   if (inner === '' || activeNode.classList.contains('main-div')) {
                        const parentNodes = Array.from(parent.childNodes).filter(node => node.nodeType === 1)
                        if (doc.body.childNodes.length > 1){
                            var checkNode = parent;
                            if(activeNode.classList.contains('main-div')) {
                                e.preventDefault();
                                checkNode = activeNode;
                            }
                            checkNode = Array.from(checkNode.childNodes).filter(node => node.nodeType === 1)
                            const previousSibling = e.target.parentNode.previousSibling;
                            if(previousSibling && checkNode.length < 2){
                                // focus on last node
                                const focusDiv = previousSibling.querySelector('.main-div');
                                let range = doc.createRange();
                                if (paragraph.nodeType === Node.TEXT_NODE) {
                                    range.setStart(focusDiv.lastChild, focusDiv.lastChild.length);
                                } else {
                                    range.selectNodeContents(focusDiv.lastChild);
                                    range.collapse(false); // collapse to end
                                }
                                const sel = doc.getSelection();
                                sel.removeAllRanges();
                                sel.addRange(range);
                            }
                        }else{
                            if (parentNodes.length < 2){
                                e.preventDefault();
                            }

                        }
                   }
                }
            };

            iframe.onload = function() {
                let fontSize = 0.955;
                let fontFamily = 'Arial Regular';
                //dynamic font size and family adjustment with preview
                const realWidth = window.innerWidth * window.devicePixelRatio;
                console.log('inn width real', realWidth, window.innerWidth, window.devicePixelRatio, window.screen.width)
                if(window.innerWidth === 1366) fontSize = 1.03;
                if(window.innerWidth === 1854) fontSize = 1.305;
                if(window.innerWidth === 1920) fontSize = 1.685;
                if(self.record.lang !== 'arabic') {
                    fontSize = fontSize + 0.02;
                    fontFamily = 'Aptos';
                }

                let doc = iframe.contentDocument || iframe.contentWindow.document;
                doc.open();
                doc.close();
                const styleTag = doc.createElement('style');
                styleTag.textContent = `
                    html, body {
                        font-family: ${fontFamily} !important;
                        border: none;
                        outline: none;
                        overflow: hidden !important;
                    }

                    body {
                        height: 100%;
                        margin: 0px !important;
                        background-color: #fff;
                        font-size: ${fontSize}rem !important;
                    }

                    body p {
                        margin: 15px 0px;
                    }

                    ul, ol {
                      padding-inline-start: 1.5em;
                    }

                    body li {
                          margin: 10px 0; !important;
                    }

                    body table {
                        margin: 15px 0px;
                    }

                    .main-div {
                        padding: 0px 10px !important;
                        min-height: 650px;
                    }

                    ul > li::marker {
                        font-size: 1.2em !important;
                        vertical-align: middle; /* try middle or baseline */
                    }

                    .main-height{
                        min-height: 450px !important;
                        min-height: 450px !important;
                    }

                    .main-div:focus {
                        outline: none;
                        border: none;
                    }

                    .sheet {
                        display: flex;
                        flex-direction: column;
                        padding: 0 10px;
                        background-color: #f0f2f5;
                        min-height: 950px !important;
                    }

                    .bg-edit {
                        background-color: #ffffff !important;
                        box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
                    }

                    .mt-10 {
                        margin-top: 10px;
                    }
                    // list class
                    .lower-greek {
                      list-style-type: lower-greek;
                    }
                    .disc {
                      list-style-type: disc;
                    }
                    .circle {
                      list-style-type: circle;
                    }
                    .square {
                      list-style-type: square;
                    }
                    //table hover
                    .table-wrapper {
                      position: relative;
                      outline: none;
                    }

                    .table-popover {
                      position: absolute;
                      background: #fff;
                      border: 1px solid #ccc;
                      border-radius: 6px;
                      box-shadow: 0 4px 8px rgba(0,0,0,0.15);
                      padding: 8px 12px;
                      font-size: 14px;
                      display: none;
                      z-index: 9999;
                    }

                    .table-wrapper:focus .popover {
                      display: block; /* show when focused */
                    }

                    .btn-bottom {
                        border-bottom: 2px solid #7C7BAD !important;
                    }

                    div[data-toggle="tooltip"]:hover {
                        color: red !important;
                        background-color: #f0f2f5 !important;
                        cursor: pointer;
                    }

                    .tooltip .tooltip-inner {
                        background-color: #7C7BAD;  /* your color */
                        margin-bottom: 3px;
                        color: #fff;
                    }

                    #tableProperties{
                        position: absolute;
                        width:550px;
                        background: #fff;
                        border: 1px solid #ccc;
                        border-radius: 6px;
                        box-shadow: 0 4px 8px rgba(0,0,0,0.15);
                        padding: 8px 12px;
                        font-size: 14px;
                        display: none;
                        z-index: 9999;
                    }

                    .color-box {
                        width: 20px;
                        height: 20px;
                        border-radius: 5px;
                        cursor: pointer;
                        border: 1px solid #ccc;
                    }

                    .color-popup {
                        position: absolute;
                        top: 45px;
                        left: 0;
                        background: white;
                        padding: 8px;
                        border-radius: 8px;
                        border: 1px solid #ddd;
                        display: none;
                        z-index: 9999;
                    }

                    .color-grid {
                        display: grid;
                        grid-template-columns: repeat(5, 1fr); /* now 5 per row */
                        gap: 6px;
                    }

                    .color-cell {
                        width: 25px;
                        height: 25px;
                        border-radius: 4px;
                        cursor: pointer;
                        border: 1px solid #ddd;
                        transition: transform 0.15s ease;   /* smooth animation */
                    }

                    .color-cell:hover {
                        transform: scale(1.25);             /* zoom effect */
                        z-index: 10;                         /* keep above others */
                    }
                    .petal {
                        width: 25px;
                        height: 25px;
                        border-radius: 4px;
                        cursor: pointer;
                        border: 1px solid #ddd;
                        transition: transform 0.15s ease;   /* smooth animation */
                    }

                    .petal:hover {
                        transform: scale(1.25);             /* zoom effect */
                        z-index: 10;                         /* keep above others */
                    }

                `;
                doc.head.appendChild(styleTag);
                doc.execCommand("defaultParagraphSeparator", false, "p");

                // reset body
                while (doc.body.firstChild) {
                  doc.body.removeChild(doc.body.firstChild);
                }

                // boostrap
                const link = doc.createElement("link");
                link.rel = "stylesheet";
                link.href = "https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/css/bootstrap.min.css";
                doc.head.appendChild(link);
                // fontSize adjustmnet
                // main nodes
                const mainNodes = Array.from(self.stringToNodes(self.record.raw_html));

                for (let i = 0; i < mainNodes.length; i++){
                    var sheet = doc.createElement('div');
                    sheet.classList.add('sheet');

                    if(i !== 0) sheet.classList.add('mt-10'); // mt for multi sheets
                    let node = mainNodes[i];
                    if (!self.record.is_edited) {
                        node.classList.add('bg-edit');
                        node.contentEditable = "true";
                    }
                    else
                        if (node.classList.contains('bg-edit')) node.classList.remove('bg-edit'); // disable editable
                    const header = self.stringToNode(self._get_header_content());
                    sheet.appendChild(header);
                    // headerNodes
                    if (i === 0){
                        var headerNodes;
                        if(!self.record.is_general){
                            if (self.record.lang === 'arabic' || self.record.lang === '"arabic"') headerNodes = Array.from(self.stringToNodes(self._get_main_arabic_header()));
                            else headerNodes = Array.from(self.stringToNodes(self._get_main_header()));
                            for (let i = 0; i < headerNodes.length; i++){
                                sheet.appendChild(headerNodes[i]);
                            }
                        }else{
                            if(node.classList.contains('main-height')) node.classList.remove('main-height');
                        }

                    }
                    // mainDiv
                    sheet.appendChild(node);
                    // text direction
                    if (self.record.lang === 'arabic') {
                        node.setAttribute("dir", "rtl")
                        node.classList.add('text-right');
                    }else {
                        node.setAttribute("dir", "ltr");
                        if(node.classList.contains('text-right')) node.classList.remove('text-right');

                    }
                    // footerNodes
                    if(i === (mainNodes.length-1)){
                        var footerNodes;
                        if(!self.record.is_general){
                            if (self.record.lang === 'arabic') footerNodes = Array.from(self.stringToNodes(self._get_main_arabic_footer()));
                            else footerNodes = Array.from(self.stringToNodes(self._get_main_footer()));
                            for (let j = 0; j < footerNodes.length; j++){
                                sheet.appendChild(footerNodes[j]);
                            }
                        }

                    }
                    sheet.appendChild(self.stringToNode(self._get_footer_content()));
                    doc.body.appendChild(sheet);
                }

                // MutationObserver to watch body changes
                const observer = new MutationObserver(resizeIframe);
                observer.observe(doc.body, {
                    childList: true,
                    subtree: true,
                    characterData: true,
                });

//                resizeIframe();
                self.setPageNumber();

                // Listen to resize inside iframe window
                doc.addEventListener("resize", resizeIframe);
                doc.body.addEventListener('beforeinput', (e) => {
                    self.lastHtml = doc.body.innerHTML;
                });
                doc.body.addEventListener("input", onEditInput);
                // handle enter key
                doc.body.addEventListener("keydown", attachKeyDown);
                doc.addEventListener('paste', function (ev) {
                    self.lastHtml = doc.body.innerHTML;
                    ev.preventDefault();
                    ev.stopImmediatePropagation();
                    const copyHtml = (ev.clipboardData || window.clipboardData).getData('text/html');
                    let text = (ev.clipboardData || window.clipboardData).getData('text/plain');
                    // Insert plain text at caret - modern way:
                    if(doc.queryCommandSupported && doc.queryCommandSupported('insertHTML') && copyHtml.includes('<table')){
                        // 1️⃣ Parse pasted HTML
                        const parser = new DOMParser();
                        const docHtml = parser.parseFromString(copyHtml, 'text/html');
                        let content = '';
                        // 2️⃣ Priority: keep only table if exists
                        const table = docHtml.querySelector('table');
                        table.style.width = '100%';
                        table.style.border = '2px solid';
                        if (table) {
                            content = table.outerHTML;
                        } else {
                            // fallback: only body content (NO html/head)
                            content = docHtml.body.innerHTML;
                        }
                        // 3️⃣ Insert cleaned content at cursor
                        doc.execCommand('insertHTML', false, content);
                    }
                    else if (doc.queryCommandSupported && doc.queryCommandSupported('insertText')) {
                        text = text.replace(/^[\s]*[•●▪◦–—-]\s+/gm, '')
                            .replace(/^[\s]*\d+[\.\)\-]\s+/gm, '')
                            .replace(/\n{2,}/g, '\n');
//                        text = text.replace(/\r\n/g, "\n");
                        let lines = text.split("\n");
                        // Remove empty or whitespace-only lines
                        let filtered = lines.filter(line => line.trim() !== "");
                        // Join back into plain text (no extra blank lines)
                        let cleanText = filtered.join("\n");
                        // Insert clean text
                        doc.execCommand("insertText", false, cleanText);
                    } else {
                        // Fallback: insert as text node at selection
                        const sel = doc.getSelection();
                        if (sel && sel.getRangeAt && sel.rangeCount) {
                            sel.deleteFromDocument();
                            sel.getRangeAt(0).insertNode(doc.createTextNode(text));
                            // move caret to end of inserted node
                            sel.collapseToEnd();
                        }
                    }
                });

                doc.addEventListener('click', function(){
                    const popover = doc.body.querySelector('.table-popover');
                    if(popover) popover.style.display = 'none';
                });

                doc.addEventListener('dblclick', function(e){
                    e.preventDefault()
                    const editableDiv = doc.body.querySelector("div[contenteditable='true']");
                    if(!editableDiv) return;
                    if(e.target.tagName !== 'TD') return;
                    let popover = doc.body.querySelector('.table-popover');
                    if (!popover){
                        popover = self.stringToNode(self._getTableContents());
                        doc.body.appendChild(popover);
                        doc.body.appendChild(self.stringToNode(self._getTableProperties()));
                    }
                    const td = getActiveNode();
                     if (!td.hasAttribute('tabindex')) {
                        td.setAttribute('tabindex', '0');
                    }

                    const rect = td.getBoundingClientRect();
                    popover.style.top  = (rect.top + 30 + doc.body.scrollTop) + "px";
                    popover.style.left = "20%";
                    popover.style.display = "block";
//                    popover.textContent = "Focused: " + td.textContent;
                    const tablePropertiesBtn = doc.querySelector('.table-properties');
                    tablePropertiesBtn.addEventListener('click', (ev) => {
                        let is_advance = false;
                        const tbPopover = doc.body.querySelector('.table-popover');
                        tbPopover.style.display = "none";
                        const rect = ev.target.getBoundingClientRect();
                        const popover = doc.body.querySelector('#tableProperties');
                        popover.style.top  = (rect.top + 10 + doc.body.scrollTop) + "px";
                        popover.style.left = "15%";
                        popover.style.display = "block";

                        const generalBtn = doc.body.querySelector('#generalProperties');
                        const advanceBtn = doc.body.querySelector('#advanceProperties');
                        const generalPage = doc.body.querySelector('#generalPage');
                        const advancePage = doc.body.querySelector('#advancePage');
                        const saveProperties = doc.body.querySelector('.save-properties');
                        generalBtn.addEventListener('click', (ev) =>{
                            is_advance = false;
                            if(!generalBtn.classList.contains('btn-bottom')) generalBtn.classList.add('btn-bottom');
                            if(advanceBtn.classList.contains('btn-bottom')) advanceBtn.classList.remove('btn-bottom');
                            if(generalPage.classList.contains('d-none')) generalPage.classList.remove('d-none');
                            if(!advancePage.classList.contains('d-none')) advancePage.classList.add('d-none');
                        });
                        advanceBtn.addEventListener('click', (ev) =>{
                            is_advance = true;
                            if(!advanceBtn.classList.contains('btn-bottom')) advanceBtn.classList.add('btn-bottom');
                            if(generalBtn.classList.contains('btn-bottom')) generalBtn.classList.remove('btn-bottom');
                            if(!generalPage.classList.contains('d-none')) generalPage.classList.add('d-none');
                            if(advancePage.classList.contains('d-none')) advancePage.classList.remove('d-none');
                        });

                        saveProperties.onclick = () =>{
                            popover.style.display = 'none';
                            if(!is_advance){
                                const $table = td.closest("table");
                                const $tr = td.closest("tr");
                                const $width = doc.getElementById('tWidth');
                                const $height = doc.getElementById('tHeight');
                                const $padding = doc.getElementById('tPadding');
                                const $spacing = doc.getElementById('tSpacing');
                                const $border = doc.getElementById('tBorder');
                                if ($width.value) td.style.width = $width.value;
                                if($height.value) td.style.lineHeight = $height.value;
                                if ($padding.value) $table.style.padding = $padding.value;
                                $table.querySelectorAll("tr, th, td").forEach(elm => {
                                    if($border.value){
                                       elm.style.borderWidth = $border.value;
                                    }
                                    if($spacing.value){
                                        elm.style.borderSpacing = $spacing.value;
                                    }
                                });
                            }else{
                                const $table = td.closest("table");
                                const $tr = td.closest("tr");
                                const borderColor = doc.getElementById('colorCodeInput');
                                const backgroundColor = doc.getElementById('bgCodeInput');
                                if(borderColor.value) $table.style.borderColor = borderColor.value;
                                $table.querySelectorAll("tr, th, td").forEach(elm => {
                                    elm.style.borderColor = borderColor.value;     // change ONLY color
                                });
                                // table row background color
                                if(backgroundColor.value) $tr.style.backgroundColor = backgroundColor.value;
                            }
                        }

                        const borderBox = doc.body.querySelector('#borderBox');
                        borderBox.addEventListener('click', (ev) =>{
                            const colorPopup = doc.body.querySelector('#colorPopup');
                            colorPopup.style.display = 'block';
                            const inputID = "colorCodeInput";
                            const cellBtn =  doc.body.querySelectorAll(".color-cell");
                            cellBtn.forEach(cell=>{
                                cell.onclick = ()=>{
                                    const color = cell.dataset.color;
                                    borderBox.style.backgroundColor = color;
                                    const input = doc.getElementById(inputID);
                                    input.value = color;
                                    colorPopup.style.display = "none";
                                }
                                const colorPicker = doc.body.querySelector(".petal");
                                colorPicker.onclick = () =>{
                                    const input = doc.getElementById('colorPicker');
                                    input.click();
                                    colorPopup.style.display = "none";
                                    input.onchange = () =>{
                                        const color = input.value;
                                        borderBox.style.backgroundColor = color;
                                        const inputBox = doc.getElementById(inputID);
                                        inputBox.value = color.toUpperCase();
                                    }
                                }
                            });
                        });

                        const backgroundBox = doc.body.querySelector('#backgroundBox');
                        backgroundBox.addEventListener('click', (ev) =>{
                            const colorPopup = doc.body.querySelector('#colorPopup');
                            colorPopup.style.display = 'block';
                            const cellBtn =  doc.body.querySelectorAll(".color-cell");
                            cellBtn.forEach(cell=>{
                                cell.onclick = ()=>{
                                    const color = cell.dataset.color;
                                    backgroundBox.style.backgroundColor = color;
                                    const input = doc.getElementById('bgCodeInput');
                                    input.value = color;
                                    colorPopup.style.display = "none";
                                }
                            });
                            const colorPicker = doc.body.querySelector(".petal");
                            colorPicker.onclick = () =>{
                                const input = doc.getElementById('colorPicker');
                                input.click();
                                colorPopup.style.display = "none";
                                input.onchange = () =>{
                                    const color = input.value;
                                    backgroundBox.style.backgroundColor = color;
                                    const inputBox = doc.getElementById('bgCodeInput');
                                    inputBox.value = color.toUpperCase();
                                }
                            }
                        });

                        const closePopover = doc.body.querySelector('.close-popover');
                        closePopover.onclick = () =>{
                            popover.style.display = 'none';
                        }
                        const cancelPopover = doc.body.querySelector('.cancel-popover');
                        cancelPopover.onclick = () =>{
                            popover.style.display = 'none';
                        }
                    });

                    // insert row above
                    const insertRowAboveBtn = doc.querySelector('.insert-row-above');
                    insertRowAboveBtn.onclick = (ev) =>{
                        popover.style.display = "none";
                        const $currentRow = $(td).closest("tr");
                        const $newRow = $currentRow.clone(false, false);
                        // clear cells except the "add" button
                        $newRow.children().each(function () {
                            if (!$(this).find(".add-row-below").length) {
                                $(this).html("");
                            }
                        });
                        // spaces for height control
                        $newRow.children("td").html("&nbsp;");
                        // insert above
                        $newRow.insertBefore($currentRow);
                    }
                    // insert row after
                    const insertRowAfterBtn = doc.querySelector('.insert-row-after');
                    insertRowAfterBtn.onclick = (ev) => {
                        ev.preventDefault();
                        popover.style.display = "none";
                        const $currentRow = $(td).closest("tr");
                        const $newRow = $currentRow.clone(false, false);
                        // clear cells except the "add" button
                        $newRow.children().each(function () {
                            if (!$(this).find(".add-row-below").length) {
                                $(this).html("");
                            }
                        });
                        // spaces for height control
                        $newRow.children("td").html("&nbsp;");
                        $newRow.insertAfter($currentRow);
                    }

                    const insertColumnBeforeBtn = doc.querySelector('.insert-column-before');
                    insertColumnBeforeBtn.onclick = (ev) =>{
                        ev.preventDefault();
                        popover.style.display = "none";
                        const colIndex = $(td).index();   // which column number it is
                        // loop every row in the table
                        const $table = $(td).closest("table");
                        $table.find("tr").each(function (i) {
                            const $cells = $(this).children("th, td")
                            // create a new empty cell
                            let $newCell;
                            if (i === 0) {
                                 $newCell = $("<th>&nbsp;</th>");
                            } else {
                                 $newCell = $("<td>&nbsp;</td>");
                            }
                            // insert before this cell index
                            $cells.eq(colIndex).before($newCell);
                        });
                    }
                    const insertColumnAfterBtn = doc.querySelector('.insert-column-after');
                    insertColumnAfterBtn.onclick = (ev) =>{
                        ev.preventDefault();
                        popover.style.display = "none";
                        const colIndex = $(td).index();   // which column number it is
                        // loop every row in the table
                        const $table = $(td).closest("table");
                        $table.find("tr").each(function (i) {
                            const $cells = $(this).children("th, td")
                            let $newCell;
                             if (i === 0) {
                                 $newCell = $("<th>&nbsp;</th>");
                             } else {
                                 $newCell = $("<td>&nbsp;</td>");
                             }
                            // insert after this cell index
                            $cells.eq(colIndex).after($newCell);
                        });
                    }
                    //delete row
                    const onDeleteRowBtn = doc.querySelector('.table-delete-row');
                    onDeleteRowBtn.onclick = (ev) => {
                        ev.preventDefault();
                        popover.style.display = "none";
                        const $row = $(td).closest("tr");
                        $row.remove();
                    }
                    // delete column
                    const onDeleteColumnBtn = doc.querySelector('.delete-column');
                    onDeleteColumnBtn.onclick = (ev) => {
                        ev.preventDefault();
                        popover.style.display = "none";
                        const $cell = $(td).closest("td, th");
                        const colIndex = $cell.index();   // column position
                        const $table = $cell.closest("table");

                        // remove that column from ALL rows (th + td)
                        $table.find("tr").each(function () {
                            $(this).children("td, th").eq(colIndex).remove();
                        });
                    }
                    // delete entire table
                    const onDeleteTableBtn = doc.querySelector('.delete-table');
                    onDeleteTableBtn.onclick = (ev) =>{
                        ev.preventDefault()
                        popover.style.display = "none";
                        const $table = $(td).closest("table");
                        $table.remove();
                    }
                    // hover msg
                    self.initPopovers(doc, 'div.hover-popover');

                });
            };

            // Init + bind
            iframe.src = "about:blank";
            textarea.style.display = "none"; // or textarea.remove();

        },
        setPageNumber: function(){
            const iframe = document.querySelector('iframe');
            if (!iframe.contentDocument) return;
            const doc = iframe.contentDocument;
            const toPages = doc.body.querySelectorAll('.topage');
            toPages.forEach(span => {
                span.textContent = toPages.length.toString();
            });
            const pages = doc.body.querySelectorAll('.page');
            pages.forEach((page, index) => {
                page.textContent = (index+1).toString();
            });
        },
        removeActiveSpan: function(node) {
            const text = node.textContent;
            node.innerText = node.textContent;
        },
        _onEditInput: function(currentContent){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe.contentDocument) return;
            const doc = iframe.contentDocument;
            while (currentContent && currentContent.nodeType === 1) {  // 1 = element node
                if (currentContent.tagName === "DIV" && currentContent.classList.contains("main-div")) {
                    break;
                }
                currentContent = currentContent.parentNode;
            }
            const currentSheet = currentContent ? currentContent.parentNode : currentContent;
            if (!currentSheet) return;
            console.log('currentContent.parentNode.scrollHeight',currentSheet.scrollHeight, currentContent.scrollHeight, self.MAX_HEIGHT)
            if (self.record.lang !== 'arabic') self.MAX_HEIGHT = 1100;
            // to prevent unsure preview condition
//            if(currentSheet === doc.body.firstElementChild){
//                self.MAX_HEIGHT = 1025;
//                if (self.record.lang !== 'arabic') self.MAX_HEIGHT = 1100;
//            }

            const sheets = doc.body.querySelectorAll('.sheet');
            if(currentSheet.scrollHeight < self.MAX_HEIGHT && currentSheet.nextSibling && sheets.length > 1) {
                self._onDrapText(currentContent)
                self.setPageNumber();
                return;
            };

            if (currentSheet.scrollHeight > self.MAX_HEIGHT){
                let closetSheet = currentSheet.nextSibling;
                while (closetSheet) {
                    if (closetSheet.classList.contains("sheet")) {
                        break;
                    }
                    closetSheet = closetSheet.nextElementSibling;
                }
                if(!closetSheet){
                    if(doc.body.childNodes.length === 3){
                        doc.body.innerHTML = self.lastHtml;

                        return Dialog.alert(self, 'Maximum pages limit reached.', {
                            title: 'Warning',
                        });
                    }
                    const closetSheet = doc.createElement('div');
                    closetSheet.classList.add('sheet','mt-10');

                    doc.body.appendChild(closetSheet); // append new sheet to iframe
                    closetSheet.appendChild(this.stringToNode(this._get_header_content()));
                    const newContent = this.stringToNode(`<div class="main-div">
                                </div>`);
                    // text direction
                    if (self.record.lang === 'arabic') {
                        newContent.setAttribute("dir", "rtl");
                        newContent.classList.add('text-right');
                    }
                    else {
                        newContent.setAttribute("dir", "ltr");
                        newContent.classList.add('text-left');
                    }
                    closetSheet.appendChild(newContent);
                    const page = doc.querySelector('.lastPage');
                    if(page) closetSheet.appendChild(page);
                    // move lastPages to last one
                    closetSheet.appendChild(this.stringToNode(this._get_footer_content()));
                    // reload
                    if(self.record.is_general) self._onEditInput(currentContent);
                }
                else{
                    let is_last = false;
                    const newContent = closetSheet.childNodes[1];
                    const page = currentSheet.querySelector('.lastPage');
                    if(page) closetSheet.insertBefore(page, newContent.nextSibling);
                    else{
                        const childNodes = Array.from(currentContent.childNodes).filter(node => node.nodeType === 1 && !node.classList.contains('fix-child')).reverse();
                        for (const node of childNodes){
                            const $node = $(node);
                            if (node.nodeType === 1 && (node.tagName === 'UL' || node.tagName === 'OL')) {
                                 // split the list
                                  const list = $node;
                                  const items = list.children('li');
                                  let newList = document.createElement(node.tagName);

                                  for (let i = items.length - 1; i >= 0; i--) {
                                        const li = items.eq(i);
                                        li.prependTo(newList);

                                        // Add new list only when it gets items
                                        if (newList.childNodes.length === 1 && !$(newContent).children(node.tagName).length) {
                                            newContent.insertBefore(newList, newContent.firstChild);
                                        }

                                        if (currentContent.scrollHeight <= self.MAX_HEIGHT) {
                                          break;
                                        }
                                  }
                                  // If list becomes empty, remove it
                                  if (list.children().length === 0) {
                                    list.remove();
                                  }
                            }else {
                              if(this._getActiveNode() === node) is_last = true;
                              const inner = node.innerHTML.replace(/&nbsp;|\s|<br\s*\/?>/gi, '').trim();
                              const currentNode = node;
                              const previousElementSibling = node.previousElementSibling;
                              newContent.insertBefore(node, newContent.firstChild);
                              // table insert only
                              if(inner === '' && currentNode.tagName !== 'TABLE' && previousElementSibling.tagName === 'TABLE'){
                                   newContent.insertBefore(previousElementSibling, newContent.firstChild);
                              }
                            }
                            if (currentSheet.scrollHeight <= self.MAX_HEIGHT) {
                              break;
                            }
                        }
                        newContent.classList.add('bg-edit');
                        newContent.contentEditable = "true";

                        if(is_last){
                            var lastNode = newContent.lastElementChild;
                            if (lastNode.tagName === 'UL' || lastNode.tagName === 'OL')
                                lastNode = lastNode.lastChild;
                            const range = doc.createRange();
                            if (lastNode.nodeType === Node.TEXT_NODE) {
                                // if last node is text → place caret at the end of text
                                range.setStart(lastNode, lastNode.length);
                            } else {
                                // otherwise place caret after the last element
                                range.selectNodeContents(lastNode);
                                range.collapse(false); // collapse to end
                            }
                            const sel = doc.getSelection();
                            sel.removeAllRanges();
                            sel.addRange(range);
                            iframe.contentWindow.focus();
                        }
                    }
                }
            }
            this.setPageNumber(); // restart page number;
        },
        _onDrapText: function(currentDiv){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe.contentDocument) return;
            const doc = iframe.contentDocument;
            let nextSibling = currentDiv.parentNode.nextSibling;

            while(nextSibling){
                 const mainDiv = nextSibling.querySelector('.main-div')
                 console.log('first element', mainDiv)
                 if(!mainDiv) return;
                 const firstChild = mainDiv.firstElementChild;
                 if(!firstChild){
                    const pages = nextSibling.querySelectorAll('.lastPage');
                    const footer =  currentDiv.parentNode.querySelector('.fix-child')
                    if(pages.length > 0 && currentDiv.scrollHeight+pages[0].scrollHeight < self.MAX_HEIGHT) {
                        currentDiv.parentNode.insertBefore(pages[0], footer);
                        if(pages.length < 2){
                            if(mainDiv){
                            doc.body.removeChild(mainDiv.parentNode);
                            self.setPageNumber(); // restart page number;
                        }
                        }
                    }
                    return;
                }
                const scrollHeight = currentDiv.parentNode.scrollHeight ;
                if(currentDiv.parentNode.scrollHeight < self.MAX_HEIGHT){
                    const childNodes = Array.from(mainDiv.childNodes).filter(node => node.nodeType === 1 && !node.classList.contains('fix-child'));
                    for (const node of childNodes){
                        if ((currentDiv.parentNode.scrollHeight + node.scrollHeight) >= self.MAX_HEIGHT) {
                          break;
                        }
                        currentDiv.appendChild(node);
                    }
                }
                currentDiv = mainDiv;
                if(!currentDiv.parentNode.nextSibling) break;
                nextSibling = currentDiv.parentNode.nextSibling;
            }

        },
        _replaceSpanWithP: function (doc) {
            const mainDiv = doc.querySelector('.main-div')
            // replace span to p
            $(mainDiv).find('span')
                .each(function () {
                    const $span = $(this);
                    const text = $span.html();
                    $span.replaceWith('<p>' + text + '</p>');
                });
            // removing br tag
            $(mainDiv).find('br')
                .each(function () {
                    $(this).remove();  // simply remove <br>
                });
        },
        initPopovers: function(iframeDoc, selector) {
            if (!iframeDoc) return;
            var nodes = iframeDoc.querySelectorAll(selector);
            var self = this;

            nodes.forEach(function(node) {
                self.addPopover(node, iframeDoc);
            });
        },
        /**
         * Reusable function to add Bootstrap popover
         */
        addPopover: function(node, iframeDoc, placement='bottom') {
            if (!node || !iframeDoc) return;

            $(node).tooltip({
                trigger: 'hover',
                placement: 'top',

                // 🔑 iframe-safe
                container: iframeDoc.body,
                boundary: 'window',
            });
        },
        _getImageUrl: function (model, res_id, field, unique) {
            return session.url('/web/image', {
                model: model,
                id: JSON.stringify(res_id),
                field: field,
                unique: unique,
            });
        },
        formatDateToInput: function(date) {
            const d = new Date(date);
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${month}/${day}/${year}`; // DD/MM/YYYY
        },
        formatDateToSave: function(date) {
            let [month, day, year] = date.split("/");
            return `${year}-${month}-${day}`; // YYYY-MM-dd
        },

        _chooseClient: function(ev){
            var self = this;
            return this.do_action({
                name: 'Select Client',
                type: 'ir.actions.act_window',
                res_model: 'partner.selection.wizard',
                target: 'new',
                views: [[false, 'form']],
                context: {'default_customer_type': ev.currentTarget.id},
            }, {
            on_close: async function () {
                const record = await self._rpc({
                    model: 'sh.letter',
                    method: 'read',
                    args: [[self.templateID]],
                });
                self.record = record[0];
                if(self.record.name){
                    const name = document.getElementById('letter_name');
                    name.innerText = self.record.name;
                }
                if (self.record.sh_partner_id){
                     if(self.partner_id === self.record.sh_partner_id[0]) return;
                     const partner = await self._rpc({
                        model: 'res.partner',
                        method: 'read',
                        args: [[self.record.sh_partner_id[0]]],
                    });
                    self.partner_id = partner[0].id
                    const unique = partner[0].__last_update;
                    const image_uri = self._getImageUrl('res.partner', self.partner_id, 'image_1920', unique);
                    const img = document.getElementById('imgClient');
                    img.src = image_uri;
                    const span = document.getElementById('sh_partner_id');
                    span.innerText = partner[0].name;
                }
            }});
        },
        _hideClientInfo: function() {
            var self = this;
            const $hide = document.getElementById('hide-client');
            $hide.classList.add('d-none');
            const nodes = document.querySelectorAll('.client-more-item');
            nodes.forEach(el => {
                el.classList.add('d-none');
            });
            const $show = document.getElementById('show-client');
            $show.classList.remove('d-none');
        },
        _showClientInfo: function() {
            var self = this;
            const $show = document.getElementById('show-client');
            $show.classList.add('d-none');
            const nodes = document.querySelectorAll('.client-more-item');
            nodes.forEach(el => {
                el.classList.remove('d-none');
            });
            const $hide = document.getElementById('hide-client');
            $hide.classList.remove('d-none');
        },
        _hideLetterInfo: function() {
            const $hide = document.getElementById('hide-letter');
            $hide.classList.add('d-none');
            const nodes = document.querySelectorAll('.letter-more-item');
            nodes.forEach(el => {
                el.classList.add('d-none');
            });
            const $show = document.getElementById('show-letter');
            $show.classList.remove('d-none');
        },
        _showLetterInfo: function() {
            var self = this;
            const $show = document.getElementById('show-letter');
            $show.classList.add('d-none');
            const nodes = document.querySelectorAll('.letter-more-item');
            nodes.forEach(el => {
                el.classList.remove('d-none');
            });
            const $hide = document.getElementById('hide-letter');
            $hide.classList.remove('d-none');
        },
        _hideCompanyInfo: function() {
            const $hide = document.getElementById('hide-company');
            $hide.classList.add('d-none');
            const nodes = document.querySelectorAll('.company-more-item');
            nodes.forEach(el => {
                el.classList.add('d-none');
            });
            const $show = document.getElementById('show-company');
            $show.classList.remove('d-none');
        },
        _showCompanyInfo: function() {
            var self = this;
            const $show = document.getElementById('show-company');
            $show.classList.add('d-none');
            const nodes = document.querySelectorAll('.company-more-item');
            nodes.forEach(el => {
                el.classList.remove('d-none');
            });
            const $hide = document.getElementById('hide-company');
            $hide.classList.remove('d-none');
        },
        _set_operation_unit: function(agreement_id){
            var self = this;
            let agreement = self.agreements.filter(o=> o.id === agreement_id);
            if(agreement.length > 0){
                agreement = agreement[0]
                if(agreement.operating_unit_id){
                    self.$('input[name="company"]').val(agreement.operating_unit_id[1]);
                    self.$('input[name="operating_unit_id"]').val(agreement.operating_unit_id[0]);
                }else{
                    self.$('input[name="company"]').val('');
                    self.$('input[name="operating_unit_id"]').val(false);
                }
                const operating_unit_id = self.companies.filter(o=> o.id === agreement.operating_unit_id[0])[0]
                // reload iframe based on operating unit
                if (self.letter_code !== operating_unit_id.code){
                    self.letter_code = operating_unit_id.code;
                    self._reloadIframe();
                }
            }
        },
        _selectWOrder: async function(ev){
            var self = this;
             var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            const innerDoc = iframe.contentDocument;
            const span = ev.currentTarget.querySelector('span');
            self.$('input[name="work_order"]').val(span.innerText);
            self.$('input[name="wo"]').val(ev.currentTarget.id);

            // close wo popover
            this.$('.form-popup-select').css('display', 'none');


            //automation
            let wOrder = self.w_orders.filter(o=> o.id === parseInt(ev.currentTarget.id));
            if(wOrder.length > 0){
                wOrder = wOrder[0];
                // project
                const $input = self.$('input[name="project"]');
                $input.val(wOrder.name);
                const $node = innerDoc.body.querySelector('.xProject');
                if($node.classList.contains('d-none')) $node.classList.remove('d-none');
                const $span = Array.from($node.childNodes).filter(node => node.nodeType === 1)[1]
                $span.innerText = wOrder.name

                // auto set agreement
                if(wOrder.agreement_id){
                    self.$('input[name="agreement"]').val(wOrder.agreement_id[1]);
                    self.$('input[name="agreement_id"]').val(wOrder.agreement_id[0]);
                    self._set_operation_unit(wOrder.agreement_id[0]);
                }else{
                    self.$('input[name="agreement"]').val('');
                    self.$('input[name="agreement_id"]').val(false);
                }
                // set client
                const span = document.getElementById('sh_partner_id');
                const img = document.getElementById('imgClient');
                if(wOrder.partner_id){
                    if(self.partner_id === wOrder.partner_id[0]) return;
                     const partner = await self._rpc({
                        model: 'res.partner',
                        method: 'read',
                        args: [[wOrder.partner_id[0]]],
                    });
                    self.partner_id = partner[0].id
                    const unique = partner[0].__last_update;
                    const image_uri = self._getImageUrl('res.partner', self.partner_id, 'image_1920', unique);
                    img.src = image_uri;
                    span.innerText = partner[0].name;
                }else{
                    self.partner_id = undefined;
                    span.innerText = '';
                    img.src = '/sh_letter_viewer/static/description/avatar_grey.png';
                }
            }
        },
        _onListWorkOrder: function(ev){
            const input = ev.currentTarget.querySelector('input');
            if (input.readOnly) return;
            // open wo popup
            this.$('.form-popup-select').css('display', 'block');
            // adjust width
            const container = document.querySelector('.form-select-container');
            const nodes = container.querySelectorAll('span');
            let maxWidth = 0;
            nodes.forEach(node => {
                const w = node.offsetWidth;   // or child.getBoundingClientRect().width
                if (w > maxWidth) maxWidth = w;
            });
            container.style.width = maxWidth + 30 + 'px';

            const orders = document.querySelectorAll('.w-order');
            orders.forEach(order=> {
                if(order.classList.contains('d-none')) order.classList.remove('d-none');
            });
        },
        _onInputWorkOrder: function(ev){
            var self = this;
            const orders = document.querySelectorAll('.w-order');
            const value = ev.target.value.toLowerCase()
            let wOrders = []
            if(value){
                wOrders = self.w_orders.filter(o => o.name.toLowerCase().includes(value) || (o.wo_ref_no && o.wo_ref_no.toLowerCase().includes(value)))
                orders.forEach(o=> {
                    const exists = wOrders.some(item => item.id === parseInt(o.id));
                    if(!exists) o.classList.add('d-none');
                    else{
                        if(o.classList.contains('d-none')) o.classList.remove('d-none');
                    }
                });
            }else{
                orders.forEach(order=> {
                    if(order.classList.contains('d-none')) order.classList.remove('d-none');
                });
            }
        },
        _selectAgreement:function(ev){
            var self = this;
            const span = ev.currentTarget.querySelector('span');
            self.$('input[name="agreement"]').val(span.innerText);
            self.$('input[name="agreement_id"]').val(ev.currentTarget.id);
            this.$('.form-popup-agreement').css('display', 'none');

            //auto set operating unit
            self._set_operation_unit(parseInt(ev.currentTarget.id));
        },
        _onListAgreement: function(ev){
            const input = ev.currentTarget.querySelector('input');
            if (input.readOnly) return;
            this.$('.form-popup-agreement').css('display', 'block');
            const orders = document.querySelectorAll('.agreement');
            orders.forEach(order=> {
                    if(order.classList.contains('d-none')) order.classList.remove('d-none');
            });
        },
        _onInputAgreement: function(ev){
            var self = this;
            const orders = document.querySelectorAll('.agreement');
            const value = ev.target.value.toLowerCase()
            let wOrders = []
            if(value){
                wOrders = self.w_orders.filter(o => o.name.toLowerCase().includes(value))
                orders.forEach(o=> {
                    const exists = wOrders.some(item => item.id === parseInt(o.id));
                    if(!exists) o.classList.add('d-none');
                    else{
                        if(o.classList.contains('d-none')) o.classList.remove('d-none');
                    }
                });
            }else{
                orders.forEach(order=> {
                    if(order.classList.contains('d-none')) order.classList.remove('d-none');
                });
            }
        },
        _selectCompany:function(ev){
            var self = this;
            const span = ev.currentTarget.querySelector('span');
            self.$('input[name="company"]').val(span.innerText);
            self.$('input[name="operation_unit_id"]').val(ev.currentTarget.id);
            this.$('.form-popup-company').css('display', 'none');
        },
        _onListCompany: function(ev){
            const input = ev.currentTarget.querySelector('input');
            if (input.readOnly) return;
            this.$('.form-popup-company').css('display', 'block');
            const orders = document.querySelectorAll('.company');
            orders.forEach(order=> {
                    if(order.classList.contains('d-none')) order.classList.remove('d-none');
            });
        },
        _onInputCompany: function(ev){
            var self = this;
            const orders = document.querySelectorAll('.company');
            const value = ev.target.value.toLowerCase()
            let wOrders = []
        },
        _onInputChange: function(ev){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe) {
                alert("Please reload url!");
                return;
            }
            const innerDoc = iframe.contentDocument;
//            const nodes = innerDoc.body.querySelectorAll('.main-div')
            const targetId = ev.currentTarget.id;
            const value = ev.currentTarget.value;
            let span;
            if (targetId === 'client' || targetId === 'department' || targetId === 'section'){
                if (targetId === 'client') span = innerDoc.getElementById('xClient');
                else if(targetId === 'department') span = innerDoc.getElementById('xDepartment');
                else if(targetId === 'section') span = innerDoc.getElementById('xSection');
            }else{
                let node;
                console.log('x Attention', targetId)
                if (targetId === 'project'){
                    node = innerDoc.body.querySelector('.xProject');
                }else if(targetId === 'location'){
                    node = innerDoc.body.querySelector('.xStation');
                }else if(targetId === 'subject'){
                    node = innerDoc.body.querySelector('.xSubject');
                }else if(targetId === 'referral'){
                    node = innerDoc.body.querySelector('.xReferral');
                }else if(targetId === 'attention'){
                    node = innerDoc.body.querySelector('.xAttention');
                }
                // unhidden or hidden div
                if(targetId === 'project' || targetId === 'location' || targetId === 'referral' || targetId === 'attention'){
                    console.log('node ---------??', node)
                    if(value){
                        if(node.classList.contains('d-none')) node.classList.remove('d-none')
                    }else{
                        node.classList.add('d-none')
                    }
                }
                span = Array.from(node.childNodes).filter(node => node.nodeType === 1)[1]
                if(targetId === 'attention') span = Array.from(node.childNodes).filter(node => node.nodeType === 1)[0]
            }
            if(span) span.innerText = value;
            const currentContent = innerDoc.body.querySelector('.main-div');
            // refresh page coz height is different from original
            self._onEditInput(currentContent);
        },
        _onchangeLang: async function(){
            var self = this;
            const lang = self.$('select[name="lang"]').val()
            if (self.record.lang !== lang){
                self.record.lang = lang;
                self._reloadIframe();
            }
        },
        _refresh_dynamic_footer: async function(){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            let doc = iframe.contentDocument;
            const page = doc.querySelector('.lastPage');
            if(!page) return;
            const $body = page.querySelector('tbody');
            var $row1 = doc.createElement('tr');
            var $row2 = doc.createElement('tr');
            var $col1 = doc.createElement('td');
            $col1.style.borderLeft = '0px';
            $col1.style.padding = '0 5px';
            const selectIds = document.getElementById('selectIds');
            const spans = selectIds.querySelectorAll('span');
            if(spans.length > 0){
                //header
                var $td1 = doc.createElement('td');
                $td1.style.borderLeft = '0px solid black';
                $td1.style.padding = '0 5px';
                let title = 'نسخة';
                if(self.record.lang !== 'arabic') title = 'Copy:'
                const div = self.stringToNode(`<div>•
                                        <u style="background:#e1d5d5;">${title}</u></div>`);
                $td1.innerHTML = div.innerHTML;
                if(self.record.lang !== 'arabic'){
                    $td1.style.borderRight = '1px solid black';
                    $td1.style.backgroundColor = '#D3D3D3';
                    $td1.style.whiteSpace = 'nowrap';
                    $col1.style.borderRight = '1px solid black';
                }
                $row1.appendChild($td1)

                // items
                if(self.record.lang !== 'arabic'){
                    spans.forEach(span =>{
                        $col1.appendChild(self.stringToNode(`<div style="font-size: 9px !important;">- <span>${span.innerText}</span></div>`))
                    });
                }else{
                    spans.forEach(span =>{
                        $col1.appendChild(self.stringToNode(`<div style="font-size: 9px !important;">-&nbsp;&nbsp;&nbsp;<span>${span.innerText}</span></div>`))
                    });
                }
                $row2.appendChild($col1);

            }

            const trashDivs = document.querySelectorAll('.trash')
            const att_types = [];
            if(self.new_attachments){
                let new_attachments = Object.values(self.new_attachments);
                const ids = new_attachments.map(item => parseInt(item.x_attachment_ids_type));
                const attachment_types = await self._rpc({
                    model: 'attachment.type',
                    method: 'read',
                    args: [ids, ['id', 'name']],
                });
                attachment_types.forEach(item =>{
                    att_types.push(item.name)
                });

            }
            const attachments = [];
            trashDivs.forEach(trash =>{
                if(trash.id) attachments.push(parseInt(trash.id));
            })
            const records = await self._rpc({
                model: 'ir.attachment',
                method: 'read',
                args: [attachments, ['id', 'name', 'x_attachment_ids_type']],
            });
            records.forEach(record =>{
                att_types.push(record.x_attachment_ids_type[1])
            })
            if(att_types.length > 0 || self.record.lang !== 'arabic'){
                // headers
                var $td2 = doc.createElement('td');
                $td2.style.width = '50%';
                $td2.style.borderRight = '0px solid black';
                $td2.style.padding = '0 5px';
                let title2 = 'المرفقات';
                if(self.record.lang !== 'arabic') title2 = 'Attachments:'
                const div = self.stringToNode(`<div>•
                                        <u style="background:#e1d5d5;">${title2}</u></div>`);
                $td2.innerHTML = div.innerHTML;
                if(self.record.lang !== 'arabic'){
                    $td2.style.backgroundColor = '#D3D3D3';
                    $td2.style.whiteSpace = 'nowrap';
                }
                $row1.appendChild($td2)
                // items
                var $col2 = doc.createElement('td');
                if(self.record.lang === 'arabic'){
                    $col2.style.borderRight = '1px solid black';
                    $col2.style.padding = '0 5px';
                }
                if(self.record.lang === 'arabic'){
                     att_types.forEach(report =>{
                        $col2.appendChild(self.stringToNode(`<div style="font-size: 9px !important;">-&nbsp;&nbsp;&nbsp;<span>${report}</span></div>`))
                    });
                }else{
                    att_types.forEach(report =>{
                        $col2.appendChild(self.stringToNode(`<div style="font-size: 9px !important;">- <span>${report}</span></div>`))
                    });
                }

                $row2.appendChild($col2);

            }
            $body.innerHTML = '';
            $body.appendChild($row1);
            $body.appendChild($row2);
        },
        _multiSelect: function(ev){
            const arrow = document.getElementById('arrow')
            if (arrow.parentNode.classList.contains('readonly')) return;
            if (arrow.innerHTML === '▼') {
                arrow.innerHTML = '▲'; // up
                this.$('.form-popup').css('display', 'block');
            } else {
                arrow.innerHTML = '▼'; // down
                this.$('.form-popup').css('display', 'none');
            }
        },
        _onAttachSender: function(targetId, innerText){
            var self = this;
            let senders = this.$('.multi-select')[0];
            let span = document.createElement('span');
            span.innerText = innerText;
            span.className = "rounded-pill p-1 tag";
            span.id = targetId;
            senders.appendChild(span);
            self._refresh_dynamic_footer();
        },
        _onSendIds: function(ev){
            const sender = document.getElementById(ev.currentTarget.id)
            const selectIds = document.getElementById('selectIds');
            const spans = selectIds.querySelectorAll('span');
            let senders = [];
            spans.forEach(span =>{
                const _id = span.id.split('_')[1]
                senders.push(parseInt(_id))
            });


            // return if already attach
            if (senders.includes(ev.currentTarget.id)) return;

            this._onAttachSender(ev.currentTarget.id, sender.innerText);
            this._multiSelect();
        },
        _onRemoveTags: function(ev){
            var self = this;
            let senders = this.$('.multi-select')[0]; // parent div
            let span = document.getElementById(ev.currentTarget.id);
            if(span) senders.removeChild(span);
            self._refresh_dynamic_footer();

            //hide popover
            const arrow = document.getElementById('arrow');
            arrow.innerHTML = '▼'; // down
            this.$('.form-popup').css('display', 'none');
        },
        _browseFile: function(){
            this.$('.attachment-popup').css('display', 'block');
        },
        _attachDiv: function(targetId=false, filename, newFile){
            var self = this;
            const attachments = document.getElementById('attachments') || this.$('#attachments')[0]
            let div = document.createElement('div');
            div.className = 'd-flex p-3 border rounded attachment w-100';
            let trashDiv = document.createElement('div');
            if(newFile) trashDiv.className = "ml-auto trash"; else trashDiv.className = "ml-auto trash d-none";
            if(targetId) trashDiv.id = targetId;
            let span = document.createElement('span');
            div.appendChild(span);
            span.innerText = filename;
            div.appendChild(trashDiv);
            let trash = self.stringToNode(`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"
                                 fill="currentColor" class="bi bi-trash-fill" viewBox="0 0 16 16">
                                <path d="M2.5 1a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1H3v9a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V4h.5a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1H10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1zm3 4a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-1 0v-7a.5.5 0 0 1 .5-.5M8 5a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-1 0v-7A.5.5 0 0 1 8 5m3 .5v7a.5.5 0 0 1-1 0v-7a.5.5 0 0 1 1 0"/>
                            </svg>`);
            trashDiv.appendChild(trash);
            attachments.appendChild(div);
            self._refresh_dynamic_footer();
        },
        _addAttachment: function(){
            var self = this;
            const input = this.$('.add_attachment')[0];   // get DOM element
            if (!input.files.length) {
                this.displayNotification({
                    type: 'warning',
                    message: 'Please select a file first!',
                });
                return;
            }
            const file = input.files[0];
            if(file){
                let name = file.name.split('.')[0]
                let filename = file.name;
                let file_type = file.type || file.name.split('.').pop()
                var reader = new FileReader();
                reader.onload = function(e){
                    if(!(name in self.new_attachments)){
                        const report_type = parseInt(self.$('select[name="report_type"]').val()) || false;
                        const mimetype = e.target.result.split(',')[0].split(':')[1].split(';')[0]
                        self.new_attachments[name] = {name: filename, type: 'binary', mimetype: mimetype,
                                                      res_model: 'sh.letter', res_id: self.templateID,datas: e.target.result.split(',')[1], x_attachment_ids_type: report_type};
                    }
                    self._attachDiv(false, filename, true);
                    $('input[name="add_attachment"]').val('');
                };
                reader.readAsDataURL(file);  // read file as base64
            }
            this.$('.attachment-popup').css('display', 'none');
        },
        _skipAction: function(){
            this.$('.attachment-popup').css('display', 'none');
        },
        _onRemoveAttachment: function(ev){
            var self = this;
            let attachments = document.getElementById('attachments'); // parent div;
            let attachment = document.getElementById(ev.currentTarget.id);
            attachments.removeChild(attachment.parentNode);
            if (ev.currentTarget.id in self.new_attachments) delete self.new_attachments[ev.currentTarget.id];
            else{
                const vals = {support_attachments: [(3, ev.currentTarget.id)]}
                this._rpc({
                    model: 'sh.letter',
                    method: 'write',
                    args: [[this.templateID], vals],
                });
            }
            self._refresh_dynamic_footer();
        },
        _viewPayment: async function(){
            var self = this;
            const action_report = await self._rpc({
                model: 'sh.letter',
                method: 'action_view_pdf_1',
                args: [[this.templateID]],
            });
            self.do_action(action_report);
        },
        _refreshIframe: async function(rawHtml){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            let doc = iframe.contentDocument;
            const wrapper = document.createElement('div');
            wrapper.innerHTML = rawHtml;
            const contents = wrapper.querySelectorAll('.content')
            if(contents !== undefined){
                wrapper.querySelectorAll('.no-select').forEach(el => {
                    const parent = el.parentNode;
                    while (el.firstChild) {
                      parent.insertBefore(el.firstChild, el);
                    }
                    parent.removeChild(el);
                });
            }
            const raw_html = `<div class="main-div main-height">${wrapper.innerHTML}</div>`
            self.record.raw_html = raw_html;
            await iframe.onload();
            doc = iframe.contentDocument;
            const mainNodes = doc.body.querySelectorAll(".main-div");
            mainNodes.forEach(node =>{
                node.classList.add('bg-edit');
                node.contentEditable = "true";
            });
        },
        _reloadIframe: async function(){
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            await iframe.onload(); // reload iframe
            const doc = iframe.contentDocument;
            const mainNodes = doc.body.querySelectorAll(".main-div");
            mainNodes.forEach(node =>{
                node.classList.add('bg-edit');
                node.contentEditable = "true";
            });
        },
        _selectPayment: async function(){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            const doc = iframe.contentDocument;
            const editableDiv = doc.body.querySelector("div[contenteditable='true']");
            if(!editableDiv) return;
            const lang = self.$('select[name="lang"]').val()
            const rawHtml = await self._rpc({
                model: 'sh.letter',
                method: 'select_format_js',
                args: [[this.templateID], lang],
            });
            self._refreshIframe(rawHtml);
        },
        _viewHandover: async function(){
            var self = this;
            const action_report = await self._rpc({
                model: 'sh.letter',
                method: 'action_view_pdf_2_js',
                args: [[this.templateID]],
            });
            self.do_action(action_report);
        },
        _selectHandover: async function(){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            const doc = iframe.contentDocument;
            const editableDiv = doc.body.querySelector("div[contenteditable='true']");
            if(!editableDiv) return;
            const lang = self.$('select[name="lang"]').val()
            const rawHtml = await self._rpc({
                model: 'sh.letter',
                method: 'select_format_1_js',
                args: [[this.templateID], lang],
            });
            self._refreshIframe(rawHtml);
        },
        _viewProject: async function(){
            var self = this;
            const action_report = await self._rpc({
                model: 'sh.letter',
                method: 'action_view_pdf_3',
                args: [[this.templateID]],
            });
            self.do_action(action_report);
        },
        _selectProject: async function(){
            var self = this;
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            const doc = iframe.contentDocument;
            const editableDiv = doc.body.querySelector("div[contenteditable='true']");
            if(!editableDiv) return;
            const lang = self.$('select[name="lang"]').val()
            const rawHtml = await self._rpc({
                model: 'sh.letter',
                method: 'select_format_2_js',
                args: [[this.templateID], lang],
            });
            self._refreshIframe(rawHtml);
        },
        _onBackPage: function(ev) {
            var self = this;
            ev.preventDefault();
            if(this.action.context.id){
                this.trigger_up('history_back');
            }else{
                self.do_action('sh_certificate.sh_letter_menu_action', {
                    'name': 'Letter',
                });
            }
        },
        _onEditPage:function(){
            var self = this;
            // show editable clients
            const client_btn = Array.from(this.$('.client-btn'));
            client_btn.forEach(btn=>{
                if(btn.classList.contains('d-none')) btn.classList.remove('d-none');
            });
            // remove readonly
            let inputs = document.querySelectorAll('.letter-input');
            if (inputs.length === 0) inputs = Array.from(this.$('.letter-input'));
            inputs.forEach(inputEl=>{
                inputEl.readOnly = false;
            });
            // remove readonly selects
            if(self.record.is_general){
                const $company = this.$('input[name="company"]');
                $company.prop('readonly', false);
                $company.removeAttr('readonly');
            }
            //selection
            let selections = document.querySelectorAll('.letter-selection');
            if (selections.length === 0) selections = Array.from(this.$('.letter-selection'));
            selections.forEach(selectEl=>{
                selectEl.disabled = false;
            });

            // allow to select senders
            const selectIds = document.getElementById('selectIds') || this.$('#selectIds')[0];
            selectIds.classList.remove('readonly');
            // allow to add attachment
            const addAttachment = document.getElementById('addAttachment')  || this.$('#addAttachment')[0];

            addAttachment.classList.remove('d-none');
            // allow to delete attachments
            const trashButtons = document.querySelectorAll('.trash') || this.$('.trash')[0];
            trashButtons.forEach(btn=>{
                if(btn.classList.contains('d-none')) btn.classList.remove('d-none');
            });

            //save
            const edit = document.getElementById('editContent') || this.$('#editContent')[0];
            edit.classList.add('d-none');
            const save = document.getElementById('saveContent') || this.$('#saveContent')[0];
            save.classList.remove('d-none');

            if(!self.record.is_edited) return;
            // iframe
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            const innerDoc = iframe.contentDocument;
            const nodes = innerDoc.body.querySelectorAll('.main-div')
            nodes.forEach(node=>{
                node.classList.add('bg-edit');
                node.contentEditable = "true";
            });
        },
        _onSavePage: async function(){
            var self = this;
            //iframe
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            const innerDoc = iframe.contentDocument;
            const page = innerDoc.querySelector('.lastPage');
            const nodes = innerDoc.body.querySelectorAll('.main-div')
            let combinedHtml = Array.from(nodes)
                               .map(node => node.outerHTML)
                               .join("");
            const project_id = self.$('input[name="wo"]').val();
            if(!project_id && !self.record.is_general){
                return Dialog.alert(self, 'Please select work order. It is mandatory !', {
                            title: 'Warning',
                        });
            }
            const agreement_id = self.$('input[name="agreement_id"]').val();
            const operating_unit_id = self.$('input[name="operating_unit_id"]').val();
            const date = self.formatDateToSave(self.$('input[name="letter_date"]').val());
            const client = document.getElementById('client').value || '';
            const department = document.getElementById('department').value || '';
            const section = document.getElementById('section').value || '';
            const location = document.getElementById('location').value || '';
            const project = document.getElementById('project').value || '';
            const subject = document.getElementById('subject').value || '';
            const attention = document.getElementById('attention').value || '';
            const referral = '';
            const lang = self.$('select[name="lang"]').val()

            // senders
            const selectIds = document.getElementById('selectIds');
            const spans = selectIds.querySelectorAll('span');
            let senders = [];
            spans.forEach(span =>{
                const _id = span.id.split('_')[1];
                senders.push(parseInt(_id));
            });
            //end
            // creating attachment
            let attachments = Object.values(self.new_attachments);
            attachments = await this._rpc({
                model: 'ir.attachment',
                method: 'create',
                args: [attachments],
            });
            const support_attachments = []
            attachments.forEach(attach =>{
                support_attachments.push([4, attach])
            });
            // end here
            const vals = {project_id: project_id ? parseInt(project_id) : false, agreement_id: agreement_id ? parseInt(agreement_id) : false, operating_unit_id: operating_unit_id ? parseInt(operating_unit_id) : false,
                          date: date, lang: lang, letter_name_line1: client, letter_name_line2: department, letter_name_line3: section,
                          sh_partner_id: self.partner_id ? self.partner_id : false, project_letter_name: project, x_building_station: location,
                          subject: subject, attention: attention, x_referel: referral, send_cc_ids: [[6, 0, senders]], footerHeight: page ? page.scrollHeight : 0,
                          support_attachments: support_attachments, raw_html: combinedHtml, general_letter_content_html: combinedHtml, is_edited: true}
            await this._rpc({
                model: 'sh.letter',
                method: 'write',
                args: [[parseInt(this.templateID)], vals],
            });

            // show editable clients
            const client_btn = document.querySelectorAll('.client-btn');
            client_btn.forEach(btn=>{
                if(!btn.classList.contains('d-none')) btn.classList.add('d-none');
            });

            const inputs = document.querySelectorAll('.letter-input');
            inputs.forEach(inputEl=>{
                inputEl.readOnly = true;
            });
            // remove readonly selects
            let selects = document.querySelectorAll('.input-select');
            if (selects.length === 0) selects = Array.from(this.$('.input-select'));
            selects.forEach(inputEl=>{
                inputEl.readOnly = true;
            });
            //selection
            const selections = document.querySelectorAll('.letter-selection');
            selections.forEach(selectEl=>{
                selectEl.disabled = true;
            });

            // readonly
            selectIds.classList.add('readonly');
            // disable to add attachment
            const addAttachment = document.getElementById('addAttachment')
            addAttachment.classList.add('d-none');
            // allow to delete attachments
            const trashButtons = document.querySelectorAll('.trash')
            trashButtons.forEach(btn=>{
                btn.classList.add('d-none');
            });
            //end

            // reset attachments array
            self.new_attachments = {};

            // disable editing view
            nodes.forEach(node=>{
                node.classList.remove('bg-edit');
                node.contentEditable = "false";
            });
            const save = document.getElementById('saveContent');
            save.classList.add('d-none');
            const edit = document.getElementById('editContent');
            edit.classList.remove('d-none');

            const record = await this._rpc({
                    model: 'sh.letter',
                    method: 'read',
                    args: [[self.templateID]],
                });
            self.record = record[0];
            // reload iframe
//            iframe.onload();

        },
        _onSendApprove: async function(){
            var self = this;
            self.do_action({
                type: 'ir.actions.act_window',
                name: 'Signature from Approvers',
                res_model: 'sign.from.wizard',
                views: [[false, 'form']],
                target: 'new',
                context: {'letter_id': self.templateID},
            }, {
                on_close: async function(){
                const record = await self._rpc({
                    model: 'sh.letter',
                    method: 'read',
                    args: [[self.templateID]],
                });
                self.record = record[0];
                // changes status in template
                self.$('input[name="status"]').val(record[0].formatted_status);
                self._hideApprovalBtn();
                // reload iframe
                const iframe = document.querySelector('iframe');
                if(!iframe) return;
                iframe.onload(); // reload iframe
            }});
        },
        _onApproveLetter: async function(){
            var self = this;
            await this._rpc({
                model: 'sh.letter',
                method: 'button_approve',
                args: [[self.templateID]],
             });
             const record = await this._rpc({
                    model: 'sh.letter',
                    method: 'read',
                    args: [[self.templateID]],
                });
             self.record = record[0];
             // changes status in template
            self.$('input[name="status"]').val(record[0].formatted_status);
            const letter_name = document.getElementById('letter_name');
            if(letter_name) letter_name.innerText = record[0].sh_sequence;
            self._hideApprovalBtn();

            // reload iframe
            const iframe = document.querySelector('iframe');
            if(!iframe) return;
            iframe.onload(); // reload iframe
        },
        _onCancelLetter: async function(){
            var self = this;
            await this._rpc({
                model: 'sh.letter',
                method: 'cancel_letter',
                args: [[self.templateID]],
             });
            const record = await this._rpc({
                model: 'sh.letter',
                method: 'read',
                args: [[self.templateID]],
            });
            self.$('input[name="status"]').val(record[0].formatted_status);
            self.record = record[0];
        },
        _onPreviewPage: async function(){
            var self = this;
            const action_report = await self._rpc({
                model: 'sh.letter',
                method: 'action_letter_print_popup',
                args: [[this.templateID]],
            });
            self.do_action(action_report);
        },
        _onPrintPage: async function(){
            var self = this;
            const action_report = await self._rpc({
                model: 'sh.letter',
                method: 'action_letter_print_direct',
                args: [[this.templateID]],
            });
            self.do_action(action_report);
        },

        _onUploadFile: function(){
            this.$('.upload_file').trigger('click');
        },

        _onFileChange: function(ev){
            var self = this;
            const file = ev.target.files[0];
            if (!file) return;
            // Validate DOCX
            if (!file.name.endsWith('.docx')) {
                Dialog.alert(self, 'Only .docx files are allowed!', {
                            title: 'Warning',
                        });
                ev.target.value = "";
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = e.target.result.split(',')[1];
                this._uploadDocx(base64, file.name);
            };
            reader.readAsDataURL(file);
        },

        _uploadDocx: function (base64, filename) {
            console.log('file name', filename)
        },

        // toolbar buttons
        _execCmd: function (cmd) {
            const iframe = document.querySelector('iframe');
            const mainDiv = iframe.contentDocument.body.querySelector("div[contenteditable='true']");
            if (!mainDiv) return;
            const doc = iframe.contentDocument;
            const activeNode = this._getActiveNode();
            var editableDiv = activeNode.parentNode;
            if (editableDiv.tagName === 'UL' || editableDiv.tagName === 'OL' || editableDiv.tagName === 'P') editableDiv = editableDiv.parentNode;
            if(!editableDiv.isContentEditable) return;
            if (cmd === 'dirLTR') {
                if (editableDiv) editableDiv.setAttribute("dir", "ltr");
            } else if (cmd === 'dirRTL') {
               if (editableDiv) editableDiv.setAttribute("dir", "rtl");
            } else {
                doc.execCommand(cmd, false, null);
            }
            editableDiv.focus();
        },
        _onBold: function () { this._execCmd('bold'); },
        _onItalic: function () { this._execCmd('italic'); },
        _onUnderline: function () { this._execCmd('underline'); },
        _onAlignLeft: function (ev) { this._execCmd('justifyLeft');},
        _onAlignCenter: function (ev) { this._execCmd('justifyCenter');},
        _onAlignRight: function () { this._execCmd('justifyRight'); },
        _textToLeft: function(ev){ this._execCmd('dirLTR'); },
        _textToRight: function(ev){ this._execCmd('dirRTL'); },

        //number list functions
        insertListWithStyle: function(typeOrClass, isOrdered=true) {
            var self = this;
            const iframe = document.querySelector('iframe');
            const doc = iframe.contentDocument || iframe.contentWindow.document;
            const sel = doc.getSelection();
            if (!sel.rangeCount) return;
            const activeNode = this._getActiveNode();
            const range = sel.getRangeAt(0);
            let container = range.startContainer;
            var editableDiv = activeNode.parentNode;
            if (editableDiv.tagName === 'UL' || editableDiv.tagName === 'OL' || editableDiv.tagName === 'P') editableDiv = editableDiv.parentNode;
            if(!editableDiv.isContentEditable) return;
            editableDiv.focus();

            doc.execCommand(isOrdered ? "insertOrderedList" : "insertUnorderedList");

            let list = sel.anchorNode;
             while (list && list.nodeName !== (isOrdered ? "OL" : "UL")) {
                list = list.parentNode;
            }

            if (list) {
//                console.log('list parent node', list.parentNode);
//                 ✅ Remove wrapping <p> if exists
                if (list.parentNode && list.parentNode.nodeName === "P") {
                    const p = list.parentNode;
                    p.parentNode.insertBefore(list, p);
                    p.remove();
                }

                if (["1", "A", "a", "I", "i"].includes(typeOrClass)) {
                    list.type = typeOrClass;
                    list.removeAttribute("class");
                } else {
                    list.removeAttribute("type");
                    list.className = typeOrClass;
                }

                if(isOrdered){
                    // ✅ Add d-none to number list dialog
                    const numberList = document.getElementById('numberList');
                    if (!numberList.classList.contains('d-none')) numberList.classList.add('d-none');
                }else{
                    // ✅ Add d-none to bullet list dialog
                    const bulletList = document.getElementById('bulletList');
                    if (!bulletList.classList.contains('d-none')) bulletList.classList.add('d-none');
                }
            }
            self._replaceSpanWithP(doc);
//            editableDiv.focus()
        },
        _numberListDown:function(){
            const iframe = document.querySelector('iframe');
            const editableDiv = iframe.contentDocument.body.querySelector("div[contenteditable='true']");
            iframe.contentDocument.body.focus();
            if(!editableDiv) return;
            const numberList = document.getElementById('numberList');
            if (numberList.classList.contains('d-none')) numberList.classList.remove('d-none');
            else numberList.classList.add('d-none');
            const bulletList = document.getElementById('bulletList');
            if (!bulletList.classList.contains('d-none')) bulletList.classList.add('d-none');
//            editableDiv.focus();

        },
        _numberDefault: function(){ this.insertListWithStyle("1"); },
        _numberLowerAlpha: function(){ this.insertListWithStyle("a"); },
        _numberLowerGreek: function(){ this.insertListWithStyle("lower-greek"); },
        _numberLowerRoman: function(){ this.insertListWithStyle("i"); },
        _numberUpperAlpha: function(){ this.insertListWithStyle("A"); },
        _numberUpperRoman: function(){ this.insertListWithStyle("I"); },

        _bulletListDown: function(){
            const iframe = document.querySelector('iframe');
            const editableDiv = iframe.contentDocument.body.querySelector("div[contenteditable='true']");
            iframe.contentDocument.body.focus();
            if(!editableDiv) return;
            const bulletList = document.getElementById('bulletList');
            if (bulletList.classList.contains('d-none')) bulletList.classList.remove('d-none');
            else bulletList.classList.add('d-none');
            // number list
            const numberList = document.getElementById('numberList');
            if (!numberList.classList.contains('d-none')) numberList.classList.add('d-none');
//            editableDiv.focus();
        },
        _insertDiscList() { this.insertListWithStyle("disc", false); },
        _insertCircleList() { this.insertListWithStyle("circle", false); },
        _insertSquareList() { this.insertListWithStyle("square", false); },

        // functions
        _getActiveNode: function(){
            const iframe = document.querySelector('iframe');
            if (!iframe.contentDocument) return;
            const doc = iframe.contentDocument;
            const editor = doc.body;
            const sel = doc.getSelection();
            if (!sel.rangeCount) {
                return null;
            }
            const node = sel.anchorNode; // where selection/cursor starts

            // If it's a text node, go up to its parent element
            const activeNode = (node.nodeType === 3 ? node.parentNode : node);

            // Ensure it belongs to editor
            if (editor.contains(activeNode)) {
                return activeNode;
            }
            return null;

        },
        _insertTable:function(ev){
            var self = this;
            const iframe = document.querySelector('iframe');
            const doc = iframe.contentDocument;
            const editableDiv = iframe.contentDocument.body.querySelector("div[contenteditable='true']");
            if(!editableDiv) return;
            const activeNode = this._getActiveNode();
            const content = (self.record.lang !== 'arabic') ? self._getEnglishTable() : self._getArabicTable();
            const newEls = Array.from(this.stringToNodes(content)).filter(node => node.nodeType === 1).reverse();
            let node = activeNode;
            if(node && node.tagName === 'TD'){
                node = node.closest('table');
            }

            if (node.nextSibling) {
                newEls.forEach(newEl=>{
                  node.parentNode.insertBefore(newEl, node.nextSibling);
                });
            } else {
                newEls.forEach(newEl=>{
                  node.parentNode.appendChild(newEl);
                });
            }
            const parentNode = activeNode.parentNode;
            // onchange width
            self._onEditInput(parentNode);

            // auto focus lastNode
            var lastNode = parentNode.lastElementChild;
            const range = doc.createRange();
            if (lastNode.nodeType === Node.TEXT_NODE) {
                // if last node is text → place caret at the end of text
                range.setStart(lastNode, lastNode.length);
            } else {
                // otherwise place caret after the last element
                range.selectNodeContents(lastNode);
                range.collapse(false); // collapse to end
            }
            const sel = doc.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
            iframe.contentWindow.focus();

            // remove active node if empty
            if(activeNode.tagName === 'TABLE') return;
            const inner = activeNode.innerHTML
                              .replace(/&nbsp;|\s|<br\s*\/?>/gi, '')
                              .trim();
            if (inner === '') parentNode.removeChild(activeNode);
        },
        stringToNode: function (htmlString) {
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlString, 'text/html');
            return doc.body.firstElementChild;
        },
        stringToNodes: function (htmlString) {
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlString, 'text/html');
            return doc.body.childNodes;
        },

        //contents
        _get_header_content(){
            var self = this;
            const name = self.record.sh_sequence || 'Draft'
            var content = ``;
            if(self.letter_code !== 'HCI'){
                content += `<div style="padding: 5px 10px;" class="row">
                                <div class="col">
                                    <div>

                                        <img src="/sh_certificate/static/description/letter-logo.png"
                                             alt="Logo"
                                             style="height: 70px; width:auto;"/>
                                    </div>
                                </div>`
                if (self.record.lang !== 'arabic')
                    content += `<div class="col text-right">
                                    <table style="width: 100%; line-height:1;">
                                    <tr>
                                      <td style="width: 40%;"></td>
                                      <td style="text-align: left;font-weight: bold;">
                                        <span>Ref. No</span>
                                      </td>
                                        <td style="text-align: left;">
                                             <span style="text-align: left;font-weight: bold;"> : ${name}</span>
                                        </td>

                                    </tr>
                                    <tr>
                                      <td></td>
                                      <td style="text-align: left;font-weight: bold;">
                                        <span>Date</span>

                                        </td>
                                        <td style="text-align: left;">
                                          <span style="text-align: left;font-weight: bold;"> :${self.record.date}</span>

                                        </td>

                                    </tr>
                                </table>
                                </div>`
                else
                    content += `<div class="col">
                                    <div style="text-align: right;">
                                         <strong><span> ${name}</span></strong>
                                         <strong><span>:الـرقـــم</span></strong>
                                    </div>
                                    <div style="text-align: right;">
                                         <strong><span> ${self.record.date}</span></strong>
                                         <strong><span>:التاريـخ</span></strong>
                                    </div>
                                </div>`
            }else{
                content += ` <div>
                                <div>
                                    <img src="/sh_certificate/static/description/hci-header.jpg"
                                         style="width:100%; height:100px;" alt="header"/>
                                </div>`
                if (self.record.lang !== 'arabic')
                    content += `<div>
                            <table style="width: 100%; line-height:1;margin-left:5%;">
                                <tr>

                                    <td style="text-align: left; font-weight: bold;">
                                        <span>Ref. No</span>
                                    </td>
                                    <td style="text-align: left; width: 90%; font-weight: bold;">

                                        <span ty>
                                            :${name}
                                        </span>
                                    </td>

                                </tr>
                                <tr>
                                    <td style="text-align: left; font-weight: bold; ">
                                        <span>Date</span>

                                    </td>
                                    <td style="text-align: left; font-weight: bold;">
                                        <span>
                                            :${self.record.date}
                                        </span>

                                    </td>

                                </tr>
                            </table>
                        </div>`
                else
                    content += `<div class="mt-2">
                                    <div style="text-align: right;">
                                         <strong><span> ${name}</span></strong>
                                         <strong><span>:الـرقـــم</span></strong>
                                    </div>
                                    <div style="text-align: right;">
                                         <strong><span> ${self.record.date}</span></strong>
                                         <strong><span>:التاريـخ</span></strong>
                                    </div>
                                </div>`

            }
            content += `</div>`
            return content
        },
        _get_main_arabic_header(){
            const self = this;
            const letter_name_line1 = self.record.letter_name_line1 || document.getElementById('client').value || '';
            const letter_name_line2 = self.record.letter_name_line2 || document.getElementById('department').value || '';
            const letter_name_line3 = self.record.letter_name_line3 || document.getElementById('section').value || '';
            const attention = self.record.attention || document.getElementById('attention').value || '';
            const project_letter_name = self.record.project_letter_name || document.getElementById('project').value || '';
//            const x_referel = self.record.x_referel || document.getElementById('referral').value || '';
            const x_building_station = self.record.x_building_station || document.getElementById('location').value || '';
            const subject = self.record.subject || document.getElementById('subject').value || '';

            var content = `<table style="margin-top:10px; width: 100%; text-align: right; line-height:1.2;"
                           dir="rtl">
                            <tr>
                                <td>
                                    <span id="xClient" style="font-weight: bold;">${letter_name_line1}</span>
                                    <br/>
                                    <span id="xDepartment" style="font-weight: bold;">${letter_name_line2}</span>
                                    <br/>
                                    <span id="xSection" style="font-weight: bold;">${letter_name_line3}</span>
                                    <br/>
                                    <div class="row">
                                        <br />
                                        <span class="solid-line"
                                              style="height: 10px;display: inline-block;width: 200px;border-bottom: 3px solid black;vertical-align: middle;margin-left: 5px;"/>
                                        <br />
                                    </div>
                                </td>
                            </tr>
                        </table>
                        <br/>`
            if(attention)
                content += `<div class="xAttention" dir="rtl" style="text-align: right; font-weight: bold; margin-right:10%;">
                            <span>${attention}</span>
                        </div>
                        <br/>`
            else
                content += `<div class="xAttention d-none" dir="rtl" style="text-align: right; font-weight: bold; margin-right:10%;">
                            <span>${attention}</span>
                        </div>
                        <br/>`
            if (project_letter_name)
                content += `<div class="xProject" style="text-align: start; margin-right:20%; line-height: 1.2;" dir="rtl">
                            <span style="font-weight: bold;">المشـروع:
                            </span>
                            <span>${project_letter_name}</span>

                        </div>`
            else
                content += `<div class="xProject d-none" style="text-align: start; margin-right:20%; line-height: 1.2;" dir="rtl">
                            <span style="font-weight: bold;">المشـروع:
                            </span>
                            <span>${project_letter_name}</span>
                        </div>`
            if (x_building_station)
                content += `<div class="xStation" style="text-align: start; margin-right:20%; line-height: 1.2;" dir="rtl">
                            <span style="font-weight: bold;">
                                المــوقـــع:
                            </span>
                            <span>${x_building_station}</span>

                        </div>`
            else
                content += `<div class=" xStation d-none" style="text-align: start; margin-right:20%; line-height: 1.2;" dir="rtl">
                            <span style="font-weight: bold;">
                                المــوقـــع:
                            </span>
                            <span>${x_building_station}</span>
                        </div>`
            content += `<div class="xSubject" style="text-align: start; margin-right:20%; line-height: 1.2;"  dir="rtl">
                        <span style="font-weight: bold;">

                            الموضوع:
                        </span>
                        <span id="xSubject">${subject}</span>
                    </div><br>`
//            if(x_referral)
//                content += `<div class="xReferral" style="text-align: start; margin-right:10%; line-height: 1.2;" dir="rtl">
//                            <span style="font-family: 'Arial Regular'; font-weight: bold;">
//
//                                الإشارة:
//                            </span>
//                            <span>${x_referral}</span>
//                        </div>`
//            else
//                content += `<div class="xReferral d-none" style="text-align: start; margin-right:10%; line-height: 1.2;" dir="rtl">
//                            <span style="font-family: 'Arial Regular'; font-weight: bold;">
//
//                                الإشارة:
//                            </span>
//                            <span>${x_referral}</span>
//                        </div>`
            content += `<br>`
            return content
        },
        _get_main_header(){
            const self = this;
            const letter_name_line1 = self.record.letter_name_line1 || document.getElementById('client').value || '';
            const letter_name_line2 = self.record.letter_name_line2 || document.getElementById('department').value || '';
            const letter_name_line3 = self.record.letter_name_line3 || document.getElementById('section').value || '';
            const attention = self.record.attention || document.getElementById('attention').value || '';
            const project_letter_name = self.record.project_letter_name || document.getElementById('project').value || '';
//            const x_referel = self.record.x_referel || document.getElementById('referral').value || '';
            const x_building_station = self.record.x_building_station || document.getElementById('location').value || '';
            const subject = self.record.subject || document.getElementById('subject').value || '';

            var content = `<div>
                                <span id="xClient" style="font-weight: bold;">${letter_name_line1}</span>
                                <br/>
                                <span id="xDepartment" style="font-weight: bold;">${letter_name_line2}</span>
                                <br/>
                                <span id="xSection" style="font-weight: bold;">${letter_name_line3}</span>
                            </div>
                            <div style="padding-bottom: 20px;">
                                <span class="solid-line" style="display: inline-block;width: 250px;height:10px;border-bottom: 2px solid black;vertical-align: middle;margin-left: 0px;"/>
                            </div>`
            if(attention)
                content += `<div class="xAttention" style="margin-left:5%; font-weight: bold;">
                                <span>Attn:</span>
                                <span> ${attention}</span>
                            </div>`
            else
                content += `<div class="xAttention d-none" style="margin-left:5%; font-weight: bold;">
                                <span>Attn:</span>
                                <span> ${attention}</span>
                            </div>`
            content += `<div style="margin-left:10%; font-weight: bold;" class="xProject">
                                <span style="font-weight: bold; ">Project:</span>
                                <span style="font-weight: normal;"> ${project_letter_name}</span>
                            </div>
                            `
            if (x_building_station)
                content += `<div class="xStation" style=" margin-left:10%; font-weight: bold; text-align: left;">
                            <span style="font-weight: bold;">Location:</span>
                            <span style="font-weight: normal;"> ${x_building_station}</span>
                        </div>`
            else
                content += `<div class="xStation d-none" style=" margin-left:10%; font-weight: bold; text-align: left;">
                            <span style="font-weight: bold;">Location:</span>
                            <span style="font-weight: normal;"> ${x_building_station}</span>
                        </div>`
            content += `<div class="xSubject" style="margin-left:10%; font-weight: bold;">
                        <span style="font-weight: bold;">Subject:</span>
                        <span>
                            <span style="font-weight: normal;"> ${subject}</span>
                        </span>
                    </div>
                    <br/>
                    `
//            if(x_referel)
//                content += `<div class="xReferral" style="margin-left:5%; text-align: left; font-weight: bold;">
//                        <span style="font-weight: bold;">Reference:</span>
//                        <span style="font-weight: normal;"> ${x_referel}</span>
//                    </div><br>`
//            else
//                 content += `<div class="xReferral d-none" style="margin-left:5%; text-align: left; font-weight: bold;">
//                        <span style="font-weight: bold;">Reference:</span>
//                        <span style="font-weight: normal;"> ${x_referel}</span>
//                    </div><br>`
            return content
        },
        _get_main_arabic_footer(){
            var self = this;
//            var content = `<table class="lastPage" style="width: 100%; font-weight: bold; text-align: center;margin-top: 10px;"
//                           dir="rtl">
//                        <tr>
//                            <td>
//                                <strong>وتفضلوا بقبول فائق الإحترام والتقدير ،،،</strong>
//                            </td>
//                        </tr>
//                    </table>`
            var content = `<div class="lastPage" style="width: 100%; padding: 0 10px; margin-top:auto;">
                        <div style="float: left; text-align: left; width: 40%;">
                            <div style="margin-top: -10px; display: flex; flex-direction: column; align-items: flex-start; gap: 10px;">`
            if(self.record.x_is_company_approval){
                if(self.record.x_need_stamp && self.record.operating_unit_id){
                    let stamp_file = "data:image/png;base64,"+self.record.operating_unit_id.stamp_file;
                    content += `<div><img
                                 src="${stamp_file}"
                                 style="height: 90px; width: 200px; top: 716px; left: 2px; position:absolute;"
                                 alt="Stamp"/></div>`
                }
                if(self.employee && self.employee.user_id.signature){
                    let signature = "data:image/png;base64,"+self.employee.user_id.signature;
                    content += `<div>
                                    <img
                                     src="${signature}"
                                     style="height: 220px; width: 1000px; margin-left: -400px; margin-top: -50px"
                                     alt="Signature"/>
                                </div>`
                }
            }else{
                if(self.record.state === 'approve'){
                    if (self.employee && self.user.signature){
                        let signature = "data:image/png;base64,"+self.employee.user_id.signature;
                        content += `<div>
                                        <img
                                         src="${signature}"
                                         style="height: 220px; width: 1000px; margin-left: -400px; margin-top: -50px"
                                         alt="Signature"/>
                                    </div>`
                    }
                    if (self.employee && self.user.x_signature){
                        let x_signature = "data:image/png;base64,"+ self.user.x_signature
                        content += `<div>
                                        <img
                                         src="${x_signature}"
                                         style="height: 100px; width: 280px; margin-top: -80px; margin-left: -20px"
                                         alt="Arabic Signature"/>
                                    </div>`
                    }
                }
            }
            content +=`</div></div>`
            content += `<div style="float: right; text-align: right; width: 30%; right: 0;">
                            <table class="table table-borderless"
                                   style="border-spacing: 0; border-collapse: collapse; font-size: 12px; " dir="rtl">

                                <tr>`
            if(self.record.send_cc_ids)
                content += `<td style="border-left: 0px; padding: 0 5px;">
                                            •
                                            <u style="background:#e1d5d5;">نسخة</u>
                                        </td>`;
            if(self.record.attachment_ids.length > 0)
                content += ` <td style="border-right: 0px solid black; padding: 0 5px; width: 50%;">
                                            •
                                            <u style="background:#e1d5d5;">المرفقات</u>
                                        </td>`;
            content += `</tr><tr>`
            if(self.record.send_cc_ids.length > 0){
                content += `<td style="border-left: 0px; padding: 0 5px;">`
                self.record.send_cc_ids.forEach(_id => {
                    let record = self.send_ids.filter(o => o.id === _id);
                    if (record)
                        content += `<div style="font-size: 9px !important;">-   
                                                    <span>${record[0].name || ''}</span>
                                                </div>`
                });
                content += `</td>`
            }
            if(self.record.attachment_ids.length > 0){
                content += `<td style="border-right: 1px solid black; padding: 0 5px;">`
                self.attachments.forEach(attach =>{
                    content += `<div style="font-size: 9px !important;">-   
                                <span>${attach.x_attachment_ids_type[1]}</span>
                            </div>`
                });
                content += `</td>`
            }
            content += `</tr>`
            content += `</table></div></div>`
            return content
        },
        _get_main_footer(){
            var self = this;
//            var content = `<div class="lastPage mt-2" style="text-align: center;">
//                                <p>
//                                    <strong>With all due respects ,
//                                    </strong>
//                                </p>
//                            </div>`
            var content = `<div class="lastPage" style="width: 100%; padding: 0 10px; margin-top: auto;">
                        <div style="float: left; text-align: left; width: 40%; font-size: 9px !important;">
                            <div style="margin-left: 30px; margin-top: -10px; display: flex; flex-direction: column; align-items: flex-start; gap: 10px;">`
            if(self.record.x_is_company_approval){
                if(self.record.x_need_stamp && self.record.operating_unit_id){
                    let stamp_file = "data:image/png;base64,"+self.record.operating_unit_id.stamp_file;
                    content += `<div>
                                    <img
                                         src="${stamp_file}"
                                         style="height: 90px; width: 200px; top: 791px; left: 131px; position:absolute;"
                                         alt="Stamp"/>
                                </div>`
                }
                if(self.employee && self.employee.user_id.signature){
                    let signature = "data:image/png;base64,"+self.employee.user_id.signature;
                    content += `<div>
                                    <img
                                         src="${signature}"
                                         style="height: 90px; width: 200px; top: 791px; left: 131px; position:absolute;"
                                         alt="Signature"/>
                                </div>`
                }
            }else{
                if(self.record.state === 'approve'){
                    if (self.employee && self.user.signature){
                        let signature = "data:image/png;base64,"+ self.user.signature;
                        content += `<div>
                                        <img
                                             src="${signature}"
                                             style="height: 90px; width: 200px; top: 791px; left: 131px; position:absolute;"
                                             alt="Signature"/>
                                    </div>`
                    }
                    if (self.employee && self.user.x_sign_english){
                        let x_sign_english = "data:image/png;base64,"+ self.user.x_sign_english
                        content += `<div>
                                        <img
                                             src="${x_sign_english}"
                                             style="height: 90px; width: 200px; top: 791px; left: 131px; position:absolute;"
                                             alt="Signature"/>
                                    </div>`
                    }
                }
            }

            content +=`</div></div>`
            content += `<div class="small-font"
                         style="margin-right: 50px; float: right; text-align: left; width: 25%; font-size: 9px !important;">
                        <table class="table table-borderless"
                               style="border-spacing: 0; border-collapse: collapse; margin-top: 10px; font-size: 9px !important;">
                            <tr>
                            `
            if(self.record.send_cc_ids)
                content += `<td style="border-right: 1px solid black; padding: 0 10px; white-space: nowrap; font-size: 10px !important; background-color: #D3D3D3">
                                    •
                                    <u>Copy:</u>
                                </td>`;
            if(self.record.attachment_ids)
                content += ` <td style="border-left: 1px solid black; padding: 0 10px; white-space: nowrap; font-size: 10px !important; background-color: #D3D3D3">
                                    •
                                    <u>Attachments:</u>
                                </td>`;
            content += `</tr><tr>`
            if(self.record.send_cc_ids){
                content += `<td>`
                self.record.send_cc_ids.forEach(_id => {
                    let record = self.send_ids.filter(o => o.id === _id);
                    if (record)
                        content += `<div style="font-size: 9px !important;">-
                                                    <span style="font-size: 9px !important;">${record[0].name || ''}</span>
                                                </div>`
                });
                content += `</td>`
            }
            if(self.record.attachment_ids.length > 0){
                content += `<td style="border-left: 1px solid black; padding: 0 10px; white-space: nowrap; font-size: 9px !important;">`
                self.attachments.forEach(attach =>{
                    content += `<div style="font-size: 9px !important;">-
                                <span>${attach.x_attachment_ids_type[1]}</span>
                            </div>`
                });
                content += `</td>`
            }
            content += `</tr>`
            content += `</table></div></div>`
            return content
        },
        _get_footer_content(){
            const content = `<div class="fix-child" style="padding: 0 10px;margin-top:auto;">
                                    <div>
                                        <img src="/sh_certificate/static/description/qr-letter.png" alt="QR Code"
                                                 style="width: 65px; height: 80px;"/>
                                        <div class="background"
                                     style="width: 95%; height: 2px; background-color: black; position:absolute;"/>
                                    </div>
                                    <div style="display:flex;">
                                        <div style="flex:1;">
                                        </div>
                                        <div  style="flex:1;text-align: center;padding: 10px;">
                                            <div name="pager">
                                                <span style="font-size:14px;">Page:</span>
                                                <span class="page" style="font-size:14px;">1</span>
                                                <span>/</span>
                                                <span style="font-size:14px;" class="topage">1</span>
                                            </div>

                                        </div>
                                        <div style="flex:1;text-align: right;">
                                            <span style="font-size:14px;" t-esc="time"/>
                                        </div>
                                    </div>
                                </div>
                                `
            return content
        },
        _getArabicTable(){
            const content = `<table class="table-wrapper" border="1" style="border-collapse: collapse; width: 100%; text-align: center; border: 2px solid black;">
                        <thead>
                            <tr style="background-color: #bfbfbf; font-weight: bold; height: 40px;">
                                <th tabindex="0">#</th>
                                <th style="border: 1px solid black;" tabindex="0"></th>
                                <th style="border: 1px solid black;" tabindex="0"></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="border: 1px solid black;" tabindex="0">1</td>
                                <td style="border: 1px solid black;" tabindex="0"></td>
                                <td style="border: 1px solid black;" tabindex="0"></td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid black;" tabindex="0">2</td>
                                <td style="border: 1px solid black;" tabindex="0"></td>
                                <td style="border: 1px solid black;" tabindex="0"></td>
                            </tr>
                        </tbody>
                    </table>
                    <p><br></p>`
            return content
        },
        _getEnglishTable(){
            const content = `
                    <table class="mb-3" border="1" style="border-collapse: collapse; width: 100%; text-align: center; border: 2px solid black;">
                        <thead>
                            <tr style="background-color: #bfbfbf; font-weight: bold; height: 40px;">
                                <th style="border: 1px solid black;">#</th>
                                <th style="border: 1px solid black;"></th>
                                <th style="border: 1px solid black;"></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="border: 1px solid black;">1</td>
                                <td style="border: 1px solid black;"></td>
                                <td style="border: 1px solid black;"></td>
                            </tr>
                            <tr>
                                <td style="border: 1px solid black;">2</td>
                                <td style="border: 1px solid black;"></td>
                                <td style="border: 1px solid black;"></td>
                            </tr>
                        </tbody>
                    </table>
                    <p><br></p>
                `;
            return content
        },
        _getTableContents(){
            const content = `<div class='table-popover'>
                               <div class="d-flex">
                                <div class="btn table-properties hover-popover mr-auto" data-toggle="tooltip" data-placement="top" title="Table Properties">
                                    <svg width="24" height="24">
                                        <path fill-rule="nonzero"
                                              d="M19 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2h14ZM5 14v4h6v-4H5Zm14 0h-6v4h6v-4Zm0-6h-6v4h6V8ZM5 12h6V8H5v4Z"></path>
                                    </svg>
                                </div>
                                <div class="btn delete-table hover-popover" data-toggle="tooltip" data-placement="right" title="Delete Table">
                                    <svg width="24" height="24">
                                        <g fill-rule="nonzero">
                                            <path d="M19 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2h14ZM5 6v12h14V6H5Z"/>
                                            <path d="m14.4 8.6 1.1 1-2.4 2.4 2.4 2.4-1.1 1.1-2.4-2.4-2.4 2.4-1-1.1 2.3-2.4-2.3-2.4 1-1 2.4 2.3z"/>
                                        </g>
                                    </svg>
                                </div>
                                <div class="btn insert-row-above mx-auto hover-popover" data-toggle="tooltip" data-placement="top" title="Insert Row Above">
                                    <svg width="24" height="24">
                                        <path fill-rule="nonzero"
                                              d="M6 4a1 1 0 1 1 0 2H5v6h14V6h-1a1 1 0 0 1 0-2h2c.6 0 1 .4 1 1v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5c0-.6.4-1 1-1h2Zm5 10H5v4h6v-4Zm8 0h-6v4h6v-4ZM12 3c.5 0 1 .4 1 .9V6h2a1 1 0 0 1 0 2h-2v2a1 1 0 0 1-2 .1V8H9a1 1 0 0 1 0-2h2V4c0-.6.4-1 1-1Z"/>
                                    </svg>
                                </div>
                                <div class="btn insert-row-after hover-popover" data-toggle="tooltip" data-placement="right" title="Insert Row Below">
                                    <svg width="24" height="24">
                                        <path fill-rule="nonzero"
                                              d="M12 13c.5 0 1 .4 1 .9V16h2a1 1 0 0 1 .1 2H13v2a1 1 0 0 1-2 .1V18H9a1 1 0 0 1-.1-2H11v-2c0-.6.4-1 1-1Zm6 7a1 1 0 0 1 0-2h1v-6H5v6h1a1 1 0 0 1 0 2H4a1 1 0 0 1-1-1V6c0-1.1.9-2 2-2h14a2 2 0 0 1 2 2v13c0 .5-.4 1-.9 1H18ZM11 6H5v4h6V6Zm8 0h-6v4h6V6Z"/>
                                    </svg>
                                </div>
                                <div class="btn table-delete-row hover-popover" data-toggle="tooltip" data-placement="right" title="Delete Row">
                                    <svg width="24" height="24">
                                        <path fill-rule="nonzero"
                                              d="M19 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2h14Zm0 2H5v3h2.5v2H5v2h2.5v2H5v3h14v-3h-2.5v-2H19v-2h-2.5V9H19V6Zm-4.7 1.8 1.2 1L13 12l2.6 3.3-1.2 1-2.3-3-2.3 3-1.2-1L11 12 8.5 8.7l1.2-1 2.3 3 2.3-3Z"/>
                                    </svg>
                                </div>
                                <div class="btn insert-column-before hover-popover ml-auto" data-toggle="tooltip" data-placement="right" title="Insert Column Before">
                                    <svg width="24" height="24">
                                        <path fill-rule="nonzero"
                                              d="M19 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 2 0v1h8V6H5v1a1 1 0 1 1-2 0V5c0-.6.4-1 1-1h15Zm0 9h-4v5h4v-5ZM8 8c.5 0 1 .4 1 .9V11h2a1 1 0 0 1 .1 2H9v2a1 1 0 0 1-2 .1V13H5a1 1 0 0 1-.1-2H7V9c0-.6.4-1 1-1Zm11-2h-4v5h4V6Z"/>
                                    </svg>
                                </div>
                                <div class="btn insert-column-after hover-popover" data-toggle="tooltip"data-placement="right" title="Insert Column After">
                                    <svg width="24" height="24">
                                        <path fill-rule="nonzero"
                                              d="M20 4c.6 0 1 .4 1 1v2a1 1 0 0 1-2 0V6h-8v12h8v-1a1 1 0 0 1 2 0v2c0 .5-.4 1-.9 1H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2h15ZM9 13H5v5h4v-5Zm7-5c.5 0 1 .4 1 .9V11h2a1 1 0 0 1 .1 2H17v2a1 1 0 0 1-2 .1V13h-2a1 1 0 0 1-.1-2H15V9c0-.6.4-1 1-1ZM9 6H5v5h4V6Z"/>
                                    </svg>
                                </div>
                                <div class="btn delete-column hover-popover" data-toggle="tooltip" data-placement="right" title="Delete Column">
                                    <svg width="24" height="24">
                                        <path fill-rule="nonzero"
                                              d="M19 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2h14Zm-4 4h-2V6h-2v2H9V6H5v12h4v-2h2v2h2v-2h2v2h4V6h-4v2Zm.3.5 1 1.2-3 2.3 3 2.3-1 1.2L12 13l-3.3 2.6-1-1.2 3-2.3-3-2.3 1-1.2L12 11l3.3-2.5Z"/>
                                    </svg>
                                </div>
                            </div>
                        </div>`
            return content
        },
        _getTableProperties(){
            const content = `<div id="tableProperties" class="border">
                <div class="p-2 d-flex">
                    <h3>Table Properties</h3>
                    <div class="btn ml-auto close-popover">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" class="bi bi-x" viewBox="0 0 16 16">
                          <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708"/>
                        </svg>
                    </div>
                </div>
                <div class="row">
                    <div class="col-2">
                         <div class="d-flex flex-column">
                            <div class="p-2 btn btn-bottom" id="generalProperties">General</div>
                            <div class="p-2 btn" id="advanceProperties">Advance</div>
                         </div>
                    </div>
                    <div class="col-10">
                        <div id="generalPage">
                            <div class="row p-2">
                                <div class="col">
                                    <div>
                                        <label>Width</label>
                                        <input id="tWidth" class="form-control bg-white" type="text"
                                               value="10%" />
                                    </div>
                                </div>
                                <div class="col">
                                    <div>
                                        <label>Height</label>
                                        <input id="tHeight" class="form-control bg-white" type="text"
                                               value="" placeholder="30px"/>
                                    </div>
                                </div>
                            </div>
                            <div class="row p-2">
                                <div class="col">
                                    <div>
                                        <label>Cell Spacing</label>
                                        <input id="tSpacing" class="form-control bg-white" type="text"
                                               value="" placeholder="2px"/>
                                    </div>
                                </div>
                                <div class="col">
                                    <div>
                                        <label>Cell Pending</label>
                                        <input id="tPadding" class="form-control bg-white" type="text"
                                               value="" placeholder="2px"/>
                                    </div>
                                </div>
                            </div>
                            <div class="row p-2">
                                <div class="col">
                                    <div>
                                        <label>Border Width</label>
                                        <input id="tBorder" class="form-control bg-white" type="text"
                                               value="2px" />
                                    </div>
                                </div>
                                <div class="col">
                                </div>
                            </div>
                        </div>
                        <div class="d-none" id="advancePage">
                            <div class="row p-2">
                                <div class="col">
                                    <label for="">Border Color</label>
                                    <div class="input-group" style="position: relative; width: 100%;">
                                        <span class="input-group-text border-end-0 p-2 bg-white" style="border-top-right-radius: 0;border-bottom-right-radius: 0;">
                                            <div id="borderBox" class="btn color-box" style="background-color: #2DC26B; border-color:rgba(34, 47, 62, .2);"></div>
                                        </span>
                                        <input id="colorCodeInput" name="colorCode" type="text" class="form-control rounded-top-right rounded-bottom-right" value="#2DC26B" readonly="readonly"/>
                                    </div>
                                    <div id="colorPopup" class="color-popup">
                                        <div class="color-grid">
                                            <div class="color-cell" style="background:#2DC26B" data-color="#2DC26B"></div>
                                            <div class="color-cell" style="background:#8BC34A" data-color="#8BC34A"></div>
                                            <div class="color-cell" style="background:#FFEB3B" data-color="#FFEB3B"></div>
                                            <div class="color-cell" style="background:#FFCDD2" data-color="#FFCDD2"></div>
                                            <div class="color-cell" style="background:#E1BEE7" data-color="#E1BEE7"></div>

                                            <div class="color-cell" style="background:#81D4FA" data-color="#81D4FA"></div>
                                            <div class="color-cell" style="background:#009688" data-color="#009688"></div>
                                            <div class="color-cell" style="background:#FF9800" data-color="#FF9800"></div>
                                            <div class="color-cell" style="background:#E040FB" data-color="#E040FB"></div>
                                            <div class="color-cell" style="background:#673AB7" data-color="#673AB7"></div>

                                            <div class="color-cell" style="background:#2196F3" data-color="#2196F3"></div>
                                            <div class="color-cell" style="background:#607D8B" data-color="#607D8B"></div>
                                            <div class="color-cell" style="background:#333" data-color="#333"></div>
                                            <div class="color-cell" style="background:#ECF0F1;" data-color="#ECF0F1"></div>
                                            <div class="color-cell" style="background:#ccc" data-color="#CCC"></div>
                                            <div class="color-cell" style="background:#999" data-color="#999"></div>
                                            <div class="color-cell" style="background:#000" data-color="#000"></div>
                                            <div class="color-cell" style="background:#fff;border:1px solid #ccc" data-color="#FFF"></div>
                                            <div class="color-cell" style="background:#fff" data-color="">
                                                <svg><path stroke="#000" stroke-width="2" d="M21 3 3 21" fill-rule="evenodd"></path></svg>
                                            </div>
                                            <div class="petal">
                                                <svg><path d="M12 3a9 9 0 0 0 0 18 1.5 1.5 0 0 0 1.1-2.5c-.2-.3-.4-.6-.4-1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8Zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" fill-rule="nonzero"></path></svg>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                             <div class="row">
                                <div class="col"></div>
                                <div class="col">
                                    <input type="color" class="d-none" value="#000000" id="colorPicker">
                                </div>
                            </div>
                            <div class="row p-2">
                                <div class="col">
                                    <label for="">Background Color</label>
                                    <div class="input-group" style="position: relative; width: 100%;">
                                        <span class="input-group-text border-end-0 p-2 bg-white" style="border-top-right-radius: 0;border-bottom-right-radius: 0;">
                                            <div id="backgroundBox" class="btn color-box" style="border-color:rgba(34, 47, 62, .2);"></div>
                                        </span>
                                        <input id="bgCodeInput" name="bgCode" type="text" class="form-control rounded-top-right rounded-bottom-right" value="" readonly="readonly">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="footer p-3">
                        <div class="btn btn-secondary cancel-popover">Cancel</div>
                        <div class="btn btn-primary save-properties">Save</div>
                    </div>
                </div>
            </div>`
            return content
        }

    });

    core.action_registry.add('sh.letter.Viewer', ShLetterViewer);
    return ShLetterViewer;
});
