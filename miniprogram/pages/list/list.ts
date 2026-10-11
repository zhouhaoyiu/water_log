import { endpoint, services } from "../../utils/config";
Page({
    socketTask: null as WechatMiniprogram.SocketTask | null,
    /**
     * 页面的初始数据
     */
    data: {
        Arr: [] as DeviceInfo[],
    },

    /**
     * 生命周期函数--监听页面加载
     */
    onLoad() {
        this.getTabBar().setData({
            selected: 0,
        });
        // 建立websocket连接
        const socketTask = wx.connectSocket({
            url: services.socket,
            success: function (_res) { },
            fail: (res) => {
                console.log(res, 123);
            },
        });
        this.socketTask = socketTask;
        socketTask.onMessage((res) => {
            // let addData = JSON.parse(res.data as string)
            // addData.new = true
            // console.log(addData);

            // this.setData({
            //     Arr: [addData, ...this.data.Arr,],
            // });

            // TODO
            let addData: DeviceInfo;
            try { addData = JSON.parse(res.data as string) as DeviceInfo; } catch { return; }
            const deviceIndex = this.data.Arr.findIndex(item => item.deviceId === addData?.deviceId);
            if (deviceIndex < 0) return;
            this.setData({
                [`Arr[${deviceIndex}].new`]: true,
            });
        });
        wx.request({
            url: endpoint("devices", "/get_all_device"),
            method: "GET",
            success: (_res: { data: DeviceInfo[] }) => {
                console.log(_res);
                this.setData({
                    Arr: _res.data,
                });
            },
        });
    },

    ackNew(item: MiniEvent<Record<string, never>, { deviceid: string; index: number }>) {
        wx.navigateTo({
            url: `/pages/details/details?deviceid=${encodeURIComponent(item.currentTarget.dataset.deviceid)}`,
        });
        this.setData({
            [`Arr[${item.currentTarget.dataset.index}].new`]: false,
        });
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
    onUnload() { this.socketTask?.close({}); },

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
