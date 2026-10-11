// @ts-nocheck
import dayjs from "dayjs";
import { endpoint } from "../../utils/config";
import Toast, {
    ToastOptionsType,
    hideToast,
} from "tdesign-miniprogram/toast/index";
const width = wx.getSystemInfoSync().windowWidth;
const draftKey = "contract-draft-v1";
const emptyIdentity = {
    mc: "", cbh: "", lxdh: "", dz: "", infoId: "", status: 0,
    searchOk: false, queriedJfh: "", ysrBase64: null, ysrSrc: null,
    ysrHasDraw: false, ysrDrawOk: false, ysrDrawShow: false,
};
Page({
    queryVersion: 0,
    pendingLog: null,
    data: {
        activeValues: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        width,
        ysrSignContext: undefined as unknown as WechatMiniprogram.CanvasContext,
        ysrSignCanvas: undefined as unknown as WechatMiniprogram.Canvas,
        ysrHasDraw: false,
        ysrDrawOk: false,
        ysrDrawShow: false,
        ysrSrc: null,
        ysrBase64: null,
        showConfirm: false,

        jfh: "",
        mc: "",
        cbh: "",
        lxdh: "",
        // sfzh: "",
        dz: "",
        infoId: "",
        searchOk: false,
        queriedJfh: "",
        searching: false,
        submitting: false,
        saveState: "",
        receipt: ""
    },
    handleChange(e: { detail: { value: number[] } }) {
        this.setData({
            activeValues: e.detail.value,
        });
    },
    openDialog() {
        if (!this.data.searchOk || this.data.queriedJfh !== this.data.jfh || this.data.submitting) return;
        this.setData({
            showConfirm: true
        })
    },
    closeDialog() {
        this.setData({
            showConfirm: false
        })
    },
    reSearch() {
        if (this.data.submitting || this.pendingLog) return;
        this.queryVersion += 1;
        this.setData({
            ysrHasDraw: false,
            ysrDrawOk: false,
            ysrDrawShow: false,
            ysrSrc: null,
            ysrBase64: null,
            jfh: "",
            mc: "",
            cbh: "",
            lxdh: "",
            // sfzh: "",
            dz: "",
            searchOk: false,
            infoId: "",
            status: 0,
            queriedJfh: "",
            searching: false,
            receipt: ""
        })
    },
    setInputData(e: unknown) {
        if (this.data.submitting || this.pendingLog) return;
        const field = e.target.dataset.inputfield;
        if (!["jfh", "lxdh"].includes(field)) return;
        if (field === "jfh") {
            this.queryVersion += 1;
            this.setData({ ...emptyIdentity, searching: false });
        }
        this.setData({
            [field]: String(e.detail.value).trim(),
        });
        this.saveDraft();
    },
    saveDraft() {
        const { jfh, infoId, lxdh, ysrBase64 } = this.data;
        try {
            wx.setStorageSync(draftKey, { jfh, infoId, lxdh, ysrBase64, pendingLog: this.pendingLog, savedAt: Date.now() });
            this.setData({ saveState: this.pendingLog ? "资料已保存，签约记录待补存" : "草稿已保存" });
            return true;
        } catch {
            this.setData({ saveState: "草稿保存失败" });
            this.handleToast({ message: "本机存储空间不足，请勿关闭页面", theme: "fail" });
            return false;
        }
    },
    retryLog() {
        const pending = this.pendingLog;
        if (!pending || this.data.submitting) return;
        this.setData({ submitting: true });
        wx.request({
            method: "POST", url: endpoint("contracts", "/SignLog/insertSignLog"), data: pending,
            success: res => {
                if (res.statusCode >= 200 && res.statusCode < 300 && (res.data === 1 || res.data === "1")) {
                    this.pendingLog = null;
                    wx.removeStorageSync(draftKey);
                    this.setData({ status: 1, receipt: pending.logTime, saveState: "签约记录已保存", showConfirm: false });
                    this.handleToast({ message: "签约完成", theme: "success" });
                } else {
                    this.setData({ saveState: "资料已保存，签约记录待补存" });
                }
            },
            fail: () => this.setData({ saveState: "资料已保存，签约记录待补存" }),
            complete: () => this.setData({ submitting: false })
        });
    },
    hide() {
        hideToast({
            context: this,
            selector: "#t-toast",
        });
    },
    submitJob() {
        if (this.data.submitting) return;
        if (this.pendingLog) { this.retryLog(); return; }
        const that = this
        if (!this.data.searchOk || !this.data.infoId || this.data.queriedJfh !== this.data.jfh || this.data.status == 1) {
            this.handleToast({
                message: "提交错误",
                theme: "fail",
            });
            return;
        }
        if (!this.data.jfh) {
            this.handleToast({
                message: "请填写缴费号",
                theme: "fail",
            });
            return;
        }
        if (!this.data.lxdh) {
            this.handleToast({
                message: "请填写联系电话",
                theme: "fail",
            });
            return;
        }
        // if (!this.data.sfzh) {
        //     this.handleToast({
        //         message: "请填写身份证号",
        //         theme: "fail",
        //     });
        //     return;
        // }
        if (!this.data.ysrBase64) {
            this.handleToast({
                message: "请用水人签字",
                theme: "fail",
            });
            return;
        }
        if (!this.saveDraft()) return;
        const snapshot = { ...this.data };
        this.setData({ submitting: true });
        wx.request({
            method: "POST",
            url: endpoint("contracts", "/Info/updateInfo"),
            data: {
                infoId: snapshot.infoId,
                lxdh: snapshot.lxdh,
                ysrBase64: snapshot.ysrBase64,
                status: 1
            },
            success(res) {
                if (res.statusCode >= 200 && res.statusCode < 300 && (res.data === 1 || res.data === "1")) {
                    that.pendingLog = {
                        logTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                        logJfh: snapshot.jfh, logCbh: snapshot.cbh,
                    };
                    that.setData({ submitting: false, saveState: "资料已保存，签约记录待补存" });
                    that.saveDraft();
                    that.retryLog();
                }
                else {
                    that.setData({ submitting: false });
                    that.handleToast({
                        message: "合同签订失败",
                        theme: "fail",
                    });
                }
            },
            fail(e) {
                that.setData({ submitting: false });
                that.handleToast({
                    message: "合同签订失败",
                    theme: "fail",
                });
            }
        })
    },
    searchInfo() {
        if (this.data.submitting || this.pendingLog) return;
        if (!this.data.jfh) {
            this.toast({
                message: "请输入缴费号后查询",
                theme: "fail",
                direction: "column",
            });
            return;
        }
        const that = this;
        const jfh = this.data.jfh.trim();
        const version = ++this.queryVersion;
        this.setData({ ...emptyIdentity, jfh, searching: true, receipt: "" });
        wx.request({
            url: endpoint("contracts", "/Info/selectInfoByJfh"),
            method: "GET",
            data: {
                jfh,
            },
            success(res) {
                if (version !== that.queryVersion || that.data.jfh !== jfh) return;
                that.setData({ searching: false });
                if (res.statusCode !== 200 || !res.data || !res.data.infoId || (res.data.jfh && String(res.data.jfh) !== jfh)) {
                    that.toast({
                        message: "未查询到信息",
                        theme: "fail",
                        direction: "column",
                    });

                } else {
                    that.setData({
                        mc: res.data.mc,
                        cbh: res.data.cbh,
                        lxdh: res.data.lxdh,
                        dz: res.data.dz,
                        infoId: res.data.infoId,
                        status: res.data.status,
                        ysrBase64: res.data.ysrBase64,
                        searchOk: true
                    });
                    that.setData({ queriedJfh: jfh });
                    const draft = wx.getStorageSync(draftKey);
                    if (res.data.status != 1 && draft && draft.jfh === jfh && draft.infoId === res.data.infoId && Date.now() - draft.savedAt < 86400000) {
                        that.setData({ lxdh: draft.lxdh, ysrBase64: draft.ysrBase64, ysrDrawOk: !!draft.ysrBase64 });
                    }
                    if (res.data.status == 1) {
                        that.setData({
                            ysrHasDraw: true,
                            ysrDrawOk: true,
                            ysrDrawShow: false,
                        })
                    }
                    that.hide();
                }
            },
            fail(e) {
                if (version !== that.queryVersion) return;
                that.setData({ ...emptyIdentity, searching: false });
                that.toast({
                    message: "未查询到信息",
                    theme: "fail",
                    direction: "column",
                });
            },
        });
        this.toast({
            message: "加载中...",
            theme: "loading",
            direction: "column",
        });
    },
    toast(option: ToastOptionsType) {
        Toast({
            context: this,
            selector: "#t-toast",
            ...option,
            direction: "column"
        });
    },
    handleToast(message: string | ToastOptionsType, theme: string) {
        this.toast({
            message: typeof message === "string" ? message : message.message,
            theme: typeof message === "string" ? theme : message.theme,
            duration: typeof message === "string" ? theme : message.duration,
        });
    },
    openSign(e: { target: { dataset: { name: string } } }) {
        if (!this.data.searchOk || this.data.submitting || this.pendingLog || this.data.status == 1) return;
        const name = e.target.dataset.name;
        if (!this.data[`${name}SignContext`]) {
            const query = wx.createSelectorQuery();
            query
                .select(`.${name}Sign`)
                .fields({ node: true })
                .exec((res) => {
                    const canvas = res[0].node;
                    canvas.width = width;
                    canvas.height = "250";
                    let canvasContext = canvas.getContext("2d");
                    canvasContext.strokeStyle = "black";
                    canvasContext.lineWidth = 2;
                    this.setData({
                        [`${name}SignContext`]: canvasContext,
                        [`${name}SignCanvas`]: canvas,
                    });
                });
        }
        this.setData({
            [`${name}DrawShow`]: true,
            [`${name}HasDraw`]: false,
            [`${name}DrawOk`]: false,
            [`${name}Src`]: "",
            [`${name}Base64`]: "",
        });
    },
    touchstart(e: {
        touches: { x: unknown; y: unknown }[];
        target: { dataset: { name: string } };
    }) {
        const name = e.target.dataset.name;
        if (this.data[`${name}DrawOk`]) {
            return;
        }
        const canvasContext = this.data[`${name}SignContext`];
        canvasContext.beginPath();
        canvasContext.moveTo(e.touches[0].x, e.touches[0].y);

        this.setData({
            [`${name}SignContext`]: canvasContext,
            [`${name}HasDraw`]: true,
        });
    },

    touchmove(e: {
        touches: { x: number | string; y: number | string }[];
        target: { dataset: { name: string } };
    }) {
        const name = e.target.dataset.name;
        if (this.data[`${name}DrawOk`]) {
            return;
        }
        var x = e.touches[0].x;
        var y = e.touches[0].y;
        let canvasContext = this.data[`${name}SignContext`];
        canvasContext.lineTo(x, y);
        canvasContext.stroke();
        this.setData({
            [`${name}SignContext`]: canvasContext,
        });
    },

    resign(e: { currentTarget: { dataset: { name: string } } }) {
        const name = e.currentTarget.dataset.name;
        let canvasContext = this.data[`${name}SignContext`];
        canvasContext.clearRect(0, 0, this.data.width, 250);
        this.setData({
            [`${name}HasDraw`]: false,
            [`${name}Src`]: null,
            [`${name}DrawOk`]: false,
            [`${name}Src`]: "",
            [`${name}Base64`]: "",
        });
    },

    signOk(e: { currentTarget: { dataset: { name: string } } }) {
        const name = e.currentTarget.dataset.name;
        let chineseName = "";
        switch (name) {
            case "ysr":
                chineseName = "用水人";
                break;
        }
        if (!this.data[`${name}HasDraw`]) {
            this.handleToast({
                message: `请${chineseName}完成签字`,
                theme: "fail"
            });
            return;
        } else {
            this.handleToast({
                message: `${chineseName}签字成功`,
                theme: "success",
                duration: 2000
            });
        }

        wx.canvasToTempFilePath(
            {
                canvas: this.data[`${name}SignCanvas`] as WechatMiniprogram.Canvas,
                success: (res) => {
                    const fileManager = wx.getFileSystemManager();
                    const base64 = fileManager.readFileSync(res.tempFilePath, "base64");

                    this.setData({
                        [`${name}Src`]: res.tempFilePath,
                        [`${name}Base64`]: base64,
                        [`${name}DrawOk`]: true,
                        [`${name}DrawShow`]: false,
                    });
                    this.saveDraft();
                    let canvasContext = this.data[`${name}SignContext`];
                    canvasContext.clearRect(0, 0, this.data.width, 250);
                },
                fail(e) {
                    console.log(e);
                },
            },
            this
        );
    },
    /**
     * 生命周期函数--监听页面加载
     */
    onLoad() {
        const draft = wx.getStorageSync(draftKey);
        if (draft && typeof draft.jfh === "string") {
            this.setData({ jfh: draft.jfh });
            if (draft.pendingLog) {
                this.pendingLog = draft.pendingLog;
                this.setData({ saveState: "资料已保存，签约记录待补存" });
            }
        }
    },

    /**
     * 生命周期函数--监听页面初次渲染完成
     */
    onReady() { },

    /**
     * 生命周期函数--监听页面显示
     */
    onShow() { },

    /**
     * 生命周期函数--监听页面隐藏
     */
    onHide() { },

    /**
     * 生命周期函数--监听页面卸载
     */
    onUnload() { },

    /**
     * 页面相关事件处理函数--监听用户下拉动作
     */
    onPullDownRefresh() { },

    /**
     * 页面上拉触底事件的处理函数
     */
    onReachBottom() { },

    /**
     * 用户点击右上角分享
     */
    onShareAppMessage() { },
});
