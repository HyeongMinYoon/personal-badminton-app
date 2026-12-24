package com.badmintonjournal.app

import android.app.Activity
import android.app.AlertDialog
import android.os.Bundle
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

@CapacitorPlugin(name = "HealthGames")
class HealthGamesPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun state(call: PluginCall) = checked(call) { call.resolve(status()) }

    @PluginMethod
    fun authorize(call: PluginCall) {
        if (HealthGameSync.client(context) == null) {
            call.reject("이 휴대폰에서 헬스 커넥트를 사용할 수 있는지 확인해 주세요.")
            return
        }
        request(call, HealthGameSync.readPermissions)
    }

    @PluginMethod
    fun authorizeBackground(call: PluginCall) = checked(call) {
        val client = HealthGameSync.client(context)
        if (client == null || !HealthGameSync.linked(context) || !HealthGameSync.supportsBackground(client)) {
            call.reject("이 휴대폰에서는 앱을 열 때 운동 기록을 가져올 수 있어요.")
            return@checked
        }
        request(call, setOf(HealthGameSync.background))
    }

    private fun request(call: PluginCall, permissions: Set<String>) {
        try {
            val contract = PermissionController.createRequestPermissionResultContract()
            startActivityForResult(call, contract.createIntent(context, permissions), "permissionResult")
        } catch (_: Exception) {
            call.reject("헬스 커넥트 권한 화면을 열지 못했어요.")
        }
    }

    @ActivityCallback
    private fun permissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        checked(call) {
            val client = HealthGameSync.client(context)
            val permissions = client?.permissionController?.getGrantedPermissions().orEmpty()
            val linked = permissions.containsAll(HealthGameSync.readPermissions)
            HealthGameSync.setLinked(context, linked)
            HealthGameSync.configureWorker(context, linked && HealthGameSync.background in permissions)
            call.resolve(status())
        }
    }

    @PluginMethod
    fun disconnect(call: PluginCall) = checked(call) {
        HealthGameSync.setLinked(context, false)
        HealthGameSync.configureWorker(context, false)
        call.resolve(status())
    }

    @PluginMethod
    fun sync(call: PluginCall) = checked(call) {
        val counts = JSArray()
        if (HealthGameSync.linked(context)) {
            HealthGameSync.scan(context)
            synchronized(VenueReceiver.LOCK) {
                val saved = VenueStore(context).read("healthCounts")
                for (id in saved.keys()) {
                    val entry = saved.getJSONObject(id)
                    counts.put(JSObject().put("activityId", "venue-$id")
                        .put("count", entry.getInt("count")).put("kind", entry.getString("kind")))
                }
            }
        }
        call.resolve(JSObject().put("counts", counts))
    }

    private suspend fun status(): JSObject {
        val sdk = HealthConnectClient.getSdkStatus(context)
        val client = HealthGameSync.client(context)
        val permissions = client?.permissionController?.getGrantedPermissions().orEmpty()
        val linked = HealthGameSync.linked(context) && permissions.containsAll(HealthGameSync.readPermissions)
        return JSObject().put("available", sdk == HealthConnectClient.SDK_AVAILABLE).put("linked", linked)
            .put("backgroundAvailable", client != null && HealthGameSync.supportsBackground(client))
            .put("background", linked && HealthGameSync.background in permissions)
    }

    private fun checked(call: PluginCall, action: suspend () -> Unit) {
        scope.launch {
            try {
                action()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                call.reject("삼성 헬스 연동을 확인할 수 없어요. 헬스 커넥트 권한과 동기화 상태를 확인해 주세요.")
            }
        }
    }
}

class HealthPrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AlertDialog.Builder(this)
            .setTitle("삼성 헬스 연동")
            .setMessage("등록된 체육관 방문 시간 안의 삼성 헬스 운동과 심박으로 경기 수를 추정합니다. 운동과 심박 원본을 서버에 보내거나 앱에 저장하지 않습니다. 앱 설정에서 연동을 끌 수 있습니다.")
            .setPositiveButton("닫기") { _, _ -> finish() }
            .setOnCancelListener { finish() }
            .show()
    }
}
