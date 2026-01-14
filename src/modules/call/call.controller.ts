import { Controller, Get, Param, UseGuards, Request, ParseIntPipe } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CallService } from './call.service';

@Controller('call')
@UseGuards(JwtAuthGuard)
export class CallController {
  constructor(private readonly callService: CallService) {}

  @Get('history')
  async getCallHistory(@Request() req) {
    const userId = req.user.id;
    return this.callService.getCallHistory(userId);
  }

  @Get('sessions/:id')
  async getCallSession(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const userId = req.user.id;
    const history = await this.callService.getCallHistory(userId);
    return history.find(call => call.id === id);
  }
}

