import werkzeug

from odoo.exceptions import AccessDenied
from odoo import api, models, fields
from ..validator import validator
from odoo.http import request
import logging

_logger = logging.getLogger(__name__)

return_fields = ['id', 'login', 'name', 'company_id']


class Employees(models.Model):
    _inherit = 'hr.employee'
    avatar = fields.Char(compute='_compute_avatar')

    @api.depends()
    def _compute_avatar(self):
        base = self.env['ir.config_parameter'].sudo().get_param('web.base.url')
        for u in self:
            u.avatar = werkzeug.urls.url_join(base, '/web/employee/avatar/%d' % u.id)


class Users(models.Model):
    _inherit = "res.users"

    access_token_ids = fields.One2many(
        string='Access Tokens',
        comodel_name='jwt_provider.access_token',
        inverse_name='user_id',
    )

    avatar = fields.Char(compute='_compute_avatar')

    def create_new_token(self):
        user = self.read(return_fields)[0]
        token = validator.create_token(user)
        return token

    def _get_last_token(self):
        query = f"""select token from jwt_provider_access_token where user_id={self.env.uid} order by expires desc limit 1"""
        self.env.cr.execute(query)
        data = self.env.cr.dictfetchone()
        if not data:
            token = self.create_new_token()
        else:
            token = data['token']
        uid = request.session.authenticate(request.session.db, self.login, password=token)
        if not uid:
            token = self.create_new_token()
        return token

    @classmethod
    def _login(cls, db, login, password, user_agent_env):
        user_id = super(Users, cls)._login(db, login, password, user_agent_env)
        if user_id:
            return user_id
        uid = validator.verify(password)
        _logger.info(uid)

        return uid

    @api.model
    def _check_credentials(self, password, user_agent_env):
        try:
            super(Users, self)._check_credentials(password, user_agent_env)
        except AccessDenied:
            # verify password as token
            if not validator.verify(password):
                raise

    @api.depends()
    def _compute_avatar(self):
        base = self.env['ir.config_parameter'].sudo().get_param('web.base.url')
        for u in self:
            u.avatar = werkzeug.urls.url_join(base, 'web/avatar/%d' % u.id)

    def to_dict(self, single=False):
        res = []
        hr_employee = self.env['hr.employee']
        for u in self:
            employee = hr_employee.search([('user_id', '=', u.id)])
            d = u.read(['email', 'name', 'avatar', 'company_id'])[0]
            if employee:
                d['employee_info'] = {
                    'db_id': employee.id,
                    'work_email': employee.work_email if employee.work_email else None,
                    'work_address_id': employee.address_id.contact_address if employee.address_id else None,
                    'employee_id': employee.emp_id if employee.emp_id else None,
                    'old_employee_id': employee.old_id if employee.old_id else None,
                    'job_id': employee.job_id.name if employee.job_id else None,
                    'personal_phone': employee.personal_phone if employee.personal_phone else None,
                    'faceid': employee.faceid if employee.faceid else None
                }
            res.append(d)

        return res[0] if single else res
