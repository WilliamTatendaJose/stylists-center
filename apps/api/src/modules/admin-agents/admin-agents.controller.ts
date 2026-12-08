import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import {
  adminAgentFilterSchema,
  grantAgentDaysSchema,
  recordAgentPaymentSchema,
  setAgentStatusSchema,
  setAgentVerificationSchema,
} from '@sc/shared';
import { readPage, searchTerm } from '../../common/paging';
import { AdminRoles, OwnerOnly } from '../admin-auth/admin-roles';
import {
  AdminJwtAuthGuard,
  type AdminAuthenticatedRequest,
} from '../admin-auth/admin-jwt-auth.guard';
import { AdminAgentsService } from './admin-agents.service';

class SetAgentStatusDto extends createZodDto(setAgentStatusSchema) {}
class RecordAgentPaymentDto extends createZodDto(recordAgentPaymentSchema) {}
class GrantAgentDaysDto extends createZodDto(grantAgentDaysSchema) {}
class SetAgentVerificationDto extends createZodDto(setAgentVerificationSchema) {}

const STORE_STATUSES = new Set([
  'active',
  'grace',
  'on_hold',
  'paused',
  'pending',
  'expired',
  'revoked',
]);

/**
 * Agents are seen by both desks: finance for subscriptions and payments,
 * support for suspensions and verification. Giving cover away is owner-only.
 */
@AdminRoles('finance', 'support')
@Controller('admin')
@UseGuards(AdminJwtAuthGuard)
export class AdminAgentsController {
  constructor(private readonly agents: AdminAgentsService) {}

  @Get('agents')
  list(
    @Query('q') q?: string,
    @Query('filter') filter?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const parsed = adminAgentFilterSchema.safeParse(filter);
    return this.agents.list({
      q: searchTerm(q),
      filter: parsed.success ? parsed.data : undefined,
      page: readPage(limit, offset),
    });
  }

  @Get('agents/:agentId')
  detail(@Param('agentId', ParseUUIDPipe) agentId: string) {
    return this.agents.detail(agentId);
  }

  @Get('store-subscriptions')
  storeSubscriptions(
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.agents.listStoreSubscriptions({
      q: searchTerm(q),
      status: status && STORE_STATUSES.has(status) ? status : undefined,
      page: readPage(limit, offset),
    });
  }

  @AdminRoles('support')
  @Post('agents/:agentId/status')
  setStatus(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: SetAgentStatusDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agents.setStatus(req.admin?.id ?? '', agentId, dto);
  }

  @AdminRoles('support')
  @Post('agents/:agentId/verification')
  setVerification(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: SetAgentVerificationDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agents.setVerification(req.admin?.id ?? '', agentId, dto);
  }

  @AdminRoles('finance')
  @Post('agents/:agentId/payments')
  recordPayment(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: RecordAgentPaymentDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agents.recordPayment(req.admin?.id ?? '', agentId, dto);
  }

  @OwnerOnly()
  @Post('agents/:agentId/grants')
  grantDays(
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: GrantAgentDaysDto,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    return this.agents.grantDays(req.admin?.id ?? '', agentId, dto);
  }
}
