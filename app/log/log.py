import sys
import os
import json
import logging
import logging.config
from datetime import datetime
from typing import Dict, Any, Optional
from pathlib import Path

from loguru import logger as loguru_logger

from app.settings import settings


class StructuredFormatter:
    """结构化日志格式化器"""
    
    def __init__(self, include_extra: bool = True):
        self.include_extra = include_extra
    
    def format(self, record: Dict[str, Any]) -> str:
        """格式化日志记录为JSON"""
        try:
            # 基础字段
            log_entry = {
                "timestamp": record["time"].isoformat() if hasattr(record["time"], 'isoformat') else str(record["time"]),
                "level": record["level"].name if hasattr(record["level"], 'name') else str(record["level"]),
                "logger": record.get("name", "unknown"),
                "module": record.get("module", "unknown"),
                "function": record.get("function", "unknown"),
                "line": record.get("line", 0),
                "message": str(record.get("message", "")),
                "process_id": record["process"].id if hasattr(record.get("process", {}), 'id') else 0,
                "thread_id": record["thread"].id if hasattr(record.get("thread", {}), 'id') else 0,
            }
        except Exception as e:
            # 如果格式化失败，返回基本信息
            return json.dumps({
                "timestamp": datetime.now().isoformat(),
                "level": "ERROR",
                "message": f"Log formatting error: {str(e)}",
                "original_message": str(record.get("message", ""))
            }, ensure_ascii=False)
        
        # 添加额外字段
        if self.include_extra and "extra" in record:
            extra_data = record["extra"]
            if extra_data:
                log_entry["extra"] = extra_data
        
        # 添加异常信息
        if record.get("exception"):
            log_entry["exception"] = {
                "type": record["exception"].type.__name__,
                "value": str(record["exception"].value),
                "traceback": record["exception"].traceback
            }
        
        return json.dumps(log_entry, ensure_ascii=False, default=str)


class OptimizedLogging:
    """优化的日志系统"""
    
    def __init__(self) -> None:
        self.debug = settings.DEBUG
        self.level = settings.LOG_LEVEL.upper() if not self.debug else "DEBUG"
        self.logs_dir = Path(settings.LOGS_ROOT)
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        
        # 日志配置
        self.log_config = {
            "rotation": "50 MB",  # 增加单个文件大小
            "retention": "30 days",  # 保留30天
            "compression": "gz",  # 使用gzip压缩
            "enqueue": True,  # 异步写入
            "backtrace": True,
            "diagnose": True,
        }
    
    def _console_format(self, record: Dict[str, Any]) -> str:
        """控制台日志格式"""
        time_str = record["time"].strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
        level = record["level"].name
        name = record["name"]
        function = record["function"]
        line = record["line"]
        message = record["message"]
        
        # 添加额外信息
        extra_info = ""
        if "extra" in record and record["extra"]:
            extra_data = record["extra"]
            if "request_id" in extra_data:
                extra_info += f" [req:{extra_data['request_id'][:8]}]"
            if "user_id" in extra_data:
                extra_info += f" [user:{extra_data['user_id']}]"
            if "duration_ms" in extra_data:
                extra_info += f" [dur:{extra_data['duration_ms']:.2f}ms]"
        
        return f"{time_str} | {level:<8} | {name}:{function}:{line}{extra_info} - {message}"
    
    def _file_format(self, record: Dict[str, Any]) -> str:
        """文件日志格式（结构化JSON）"""
        try:
            formatter = StructuredFormatter()
            return formatter.format(record)
        except Exception as e:
            # 如果格式化失败，使用简单格式
            time_str = record["time"].strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
            level = record["level"].name
            name = record["name"]
            message = record["message"]
            return f"{time_str} | {level} | {name} - {message}"
    
    def setup_logger(self):
        """设置日志系统"""
        # 配置标准logging模块
        logging.config.dictConfig(settings.LOGGING_CONFIG)
        
        # 移除默认处理器
        loguru_logger.remove()
        
        # 控制台输出（开发环境彩色，生产环境简洁）
        if self.debug:
            # 开发环境：彩色输出
            loguru_logger.add(
                sink=sys.stdout,
                level=self.level,
                format="<green>{time:YYYY-MM-DD HH:mm:ss.SSS}</green> | <level>{level: <8}</level> | <cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - <level>{message}</level>",
                colorize=True,
                backtrace=True,
                diagnose=True,
            )
        else:
            # 生产环境：结构化输出
            loguru_logger.add(
                sink=sys.stdout,
                level=self.level,
                format=self._console_format,
                colorize=False,
                backtrace=False,
                diagnose=False,
            )
        
        # 简化的文件日志配置，避免格式化错误
        simple_format = "{time:YYYY-MM-DD HH:mm:ss.SSS} | {level} | {name}:{function}:{line} - {message}"
        
        # 应用日志文件
        loguru_logger.add(
            sink=self.logs_dir / "app.log",
            level="INFO",
            format=simple_format,
            **self.log_config
        )
        
        # 错误日志文件
        loguru_logger.add(
            sink=self.logs_dir / "error.log",
            level="ERROR",
            format=simple_format,
            **self.log_config
        )
        
        return loguru_logger
    
    def get_structured_logger(self, name: str) -> 'StructuredLogger':
        """获取结构化日志记录器"""
        return StructuredLogger(name, loguru_logger)


class StructuredLogger:
    """结构化日志记录器包装器"""
    
    def __init__(self, name: str, logger):
        self.name = name
        self.logger = logger
    
    def _log_with_context(self, level: str, message: str, **kwargs):
        """带上下文的日志记录"""
        extra = kwargs.pop("extra", {})
        extra.update(kwargs)
        
        # 添加通用上下文
        extra["logger_name"] = self.name
        extra["timestamp"] = datetime.now().isoformat()
        
        getattr(self.logger, level.lower())(message, extra=extra)
    
    def debug(self, message: str, **kwargs):
        """调试日志"""
        self._log_with_context("DEBUG", message, **kwargs)
    
    def info(self, message: str, **kwargs):
        """信息日志"""
        self._log_with_context("INFO", message, **kwargs)
    
    def warning(self, message: str, **kwargs):
        """警告日志"""
        self._log_with_context("WARNING", message, **kwargs)
    
    def error(self, message: str, **kwargs):
        """错误日志"""
        self._log_with_context("ERROR", message, **kwargs)
    
    def critical(self, message: str, **kwargs):
        """严重错误日志"""
        self._log_with_context("CRITICAL", message, **kwargs)
    
    def performance(self, message: str, duration_ms: float, **kwargs):
        """性能日志"""
        kwargs["performance"] = True
        kwargs["duration_ms"] = duration_ms
        self._log_with_context("INFO", message, **kwargs)
    
    def audit(self, message: str, user_id: Optional[str] = None, action: Optional[str] = None, **kwargs):
        """审计日志"""
        kwargs["audit"] = True
        if user_id:
            kwargs["user_id"] = user_id
        if action:
            kwargs["action"] = action
        self._log_with_context("INFO", message, **kwargs)
    
    def access(self, message: str, method: str, path: str, status_code: int, duration_ms: float, **kwargs):
        """访问日志"""
        kwargs["access"] = True
        kwargs["method"] = method
        kwargs["path"] = path
        kwargs["status_code"] = status_code
        kwargs["duration_ms"] = duration_ms
        self._log_with_context("INFO", message, **kwargs)


# 全局日志实例
optimized_logging = OptimizedLogging()
logger = optimized_logging.setup_logger()

# 便捷函数
def get_logger(name: str) -> StructuredLogger:
    """获取结构化日志记录器"""
    return optimized_logging.get_structured_logger(name)
