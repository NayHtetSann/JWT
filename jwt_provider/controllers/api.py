# -*- coding: utf-8 -*-
import werkzeug
from odoo import http
from odoo.http import request
from odoo.addons.auth_signup.models.res_users import SignupError
import json
from ..validator import validator
from ..jwt_http import jwt_http
from odoo.exceptions import UserError, AccessDenied

import logging

_logger = logging.getLogger(__name__)

SENSITIVE_FIELDS = ['password', 'password_crypt', 'new_password', 'create_uid', 'write_uid']


class JwtController(http.Controller):

    @http.route('/api/v1/login', type='http', auth='public', csrf=False, cors='*', methods=['POST'])
    def login(self, **kw):
        raw_body_data = http.request.httprequest.data
        my_json = raw_body_data.decode('utf8').replace("'", '"')
        data = json.loads(my_json)
        if not data.get('email') or not data.get('password'):
            return jwt_http.errcode(code=400,
                                    message='LOGIN: missing 2 required positional arguments: "email" or "password"')
        return jwt_http.do_login(data.get('email'), data.get('password'))

    def _signup_with_values(self, **values):
        request.env['res.users'].sudo().signup(values, None)
        request.env.cr.commit()  # as authenticate will use its own cursor we need to commit the current transaction
        self.signup_email(values)

    def signup_email(self, values):
        user_sudo = request.env['res.users'].sudo().search([('login', '=', values.get('login'))])
        template = request.env.ref('auth_signup.mail_template_user_signup_account_created', raise_if_not_found=False)
        if user_sudo and template:
            template.sudo().with_context(
                lang=user_sudo.lang,
                auth_login=werkzeug.url_encode({'auth_login': user_sudo.email}),
            ).send_mail(user_sudo.id, force_send=True)
