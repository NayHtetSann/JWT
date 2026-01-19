from odoo import http, Command
from odoo.http import request
from odoo.addons.web.controllers.utils import ensure_db
import logging

_logger = logging.getLogger(__name__)


class Main(http.Controller):

    @http.route("/auth/signin", type="http", auth="public", )
    def auto_login_redirect_link(self, **kwargs):
        ensure_db()
        qcontext = kwargs
        # redirect = qcontext.get('redirect')
        order_id = qcontext.get('order_id', False)
        token = qcontext.get('token', False)

        if not qcontext.get('login') and not qcontext.get('password'):
            return request.redirect_query('/web/login', query=request.params, code=303)
        if not request.session.db:
            request.session.db = http.db_list()[0]
        if not request.env["res.users"].sudo().search_count(
                [("login", "=", qcontext.get("login")), ('active', '=', True)], limit=1):
            qcontext = qcontext.pop('order_id')
            qcontext = qcontext.pop('token')
            qcontext = qcontext.pop('redirect')
            request.env['res.users'].sudo()._create_internal_user_from_template(qcontext)
            request.env.cr.commit()
        if not request.session.uid:
            credential = {'login': qcontext.get('login'), 'password': qcontext.get('password'), 'type': 'password'}
            request.session.authenticate(request.session.db, credential)
        if order_id:
            record = request.env['spreadsheet.spreadsheet'].sudo().search([('relation_id', '=', order_id)])
            if not record:
                record = request.env['spreadsheet.spreadsheet'].sudo().create(
                    {'name': 'Template.xlsx', 'is_draft': True, 'relation_id': order_id, 'token': token})
        else:
            record = request.env['spreadsheet.spreadsheet'].sudo().search([('is_draft', '=', True)])
            if not record:
                record = request.env['spreadsheet.spreadsheet'].sudo().create(
                    {'name': 'Template.xlsx', 'is_draft': True})
        action = \
        request.env["ir.actions.act_window"].sudo()._for_xml_id('spreadsheet_oca.spreadsheet_spreadsheet_act_window')[
            'id']
        redirect = f'/odoo/action-{action}/{record.id}/action_spreadsheet_oca?spreadsheet_id={record.id}'

        return request.redirect(redirect, code=303)

    @http.route("/open/spreadsheet", type="http", auth="public", )
    def _open_spreadsheet(self, **kwargs):
        ensure_db()
        qcontext = kwargs
        view_type = qcontext.get('view_type', '')
        spreadsheet_id = qcontext.get('spreadsheet_id', False)
        token = qcontext.get('token', False)

        if not qcontext.get('login') and not qcontext.get('password'):
            return request.redirect_query('/web/login', query=request.params, code=303)
        if not request.session.db:
            request.session.db = http.db_list()[0]
        if not request.session.uid:
            credential = {'login': qcontext.get('login'), 'password': qcontext.get('password'), 'type': 'password'}
            request.session.authenticate(request.session.db, credential)
        if view_type != 'current':
            record = request.env['spreadsheet.spreadsheet'].sudo().browse(int(spreadsheet_id))
            record = record.copy({'token': token})
            spreadsheet_id = record.id
        action = \
            request.env["ir.actions.act_window"].sudo()._for_xml_id(
                'spreadsheet_oca.spreadsheet_spreadsheet_act_window')[
                'id']
        redirect = f'/odoo/action-{action}/{spreadsheet_id}/action_spreadsheet_oca?spreadsheet_id={spreadsheet_id}'

        return request.redirect(redirect, code=303)
